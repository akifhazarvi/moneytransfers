/**
 * Prerendered HTML is validly nested: no block element inside a phrasing one,
 * no end tag that closes over an open child.
 *
 * WHY
 * Two crawler audits (2026-11-29, 2026-12-16) reported "closing tag and the
 * currently open tag do not match" on /exchange-rates. The cause of the first
 * was a <div> inside a <span>: `EligibleLink` renders a <span>, not an <a>,
 * when its target is not Google-eligible (rule 14), so any block markup written
 * inside a link is invalid on exactly those pages — and which pages those are
 * changes with the eligibility list, so it cannot be seen by reading the
 * source. Browsers repair it silently; stricter parsers (several SEO crawlers)
 * report it, once per repeated card. The 2026-11-29 fix was checked by hand
 * and the same defect was still on /exchange-rates/history (3 cards), on the
 * SWIFT-code pages (up to 96 each) and on the homepage.
 *
 * What is asserted: html-validate's structural rules over every prerendered
 * page — close-order, element-permitted-content, element-permitted-parent,
 * element-permitted-order. Style rules (self-closing void elements,
 * `fetchPriority` case) are not checks of nesting and are left out.
 *
 * RATCHET
 * Existing violations are recorded per page in `html-structure-baseline.json`.
 * A page may have fewer than its baseline, never more; a page that is not in
 * the file must have none. So new markup cannot add a violation anywhere,
 * while the debt on other pages is paid down on its own schedule (run with
 * `--update` after fixing a page, and commit the lower numbers).
 *
 * Usage: npx tsx scripts/check-html-structure.ts [--update]   (needs a build; postbuild)
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { HtmlValidate } from "html-validate";

const APP = join(__dirname, "..", ".next/server/app/en");
const BASELINE_FILE = join(__dirname, "html-structure-baseline.json");
const UPDATE = process.argv.includes("--update");

if (!existsSync(APP)) {
  console.error("check:html-structure needs a build first — run `npm run build`.");
  process.exit(1);
}

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const validator = new HtmlValidate({
  root: true,
  rules: {
    "close-order": "error",
    "element-permitted-content": "error",
    "element-permitted-parent": "error",
    "element-permitted-order": "error",
  },
});

async function main() {
  const baseline: Record<string, number> = existsSync(BASELINE_FILE)
    ? JSON.parse(readFileSync(BASELINE_FILE, "utf8"))
    : {};

  const counts: Record<string, number> = {};
  const examples: Record<string, string> = {};
  const files = walk(APP).sort();
  for (const file of files) {
    const page = "/" + relative(APP, file).replace(/\.html$/, "");
    const report = await validator.validateString(readFileSync(file, "utf8"), file);
    const messages = report.results.flatMap((r) => r.messages);
    if (messages.length) {
      counts[page] = messages.length;
      examples[page] = `${messages[0].ruleId}: ${messages[0].message}`;
    }
  }

  if (UPDATE) {
    const sorted = Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)));
    writeFileSync(BASELINE_FILE, JSON.stringify(sorted, null, 2) + "\n");
    console.log(
      `check:html-structure — baseline written: ${Object.keys(sorted).length} of ${files.length} pages, ` +
        `${Object.values(sorted).reduce((a, b) => a + b, 0)} violations.`,
    );
    return;
  }

  const failures: string[] = [];
  const improved: string[] = [];
  for (const [page, n] of Object.entries(counts)) {
    const allowed = baseline[page] ?? 0;
    if (n > allowed) failures.push(`  ${page}: ${n} violations (allowed ${allowed}) — e.g. ${examples[page]}`);
  }
  for (const [page, allowed] of Object.entries(baseline)) {
    const n = counts[page] ?? 0;
    if (n < allowed) improved.push(`${page} ${allowed} → ${n}`);
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (failures.length) {
    console.error(
      `check:html-structure — FAILED. ${failures.length} page(s) have more structural HTML violations than their baseline:\n` +
        failures.join("\n") +
        `\n\nA block element (<div>, <p>, <h3>…) sits inside an element that allows only inline content.\n` +
        `If it is inside a <Link>, remember EligibleLink renders a <span> for non-eligible targets:\n` +
        `use block/flex <span>s there. Inspect with:  npx html-validate .next/server/app/en/<page>.html`,
    );
    process.exit(1);
  }
  console.log(
    `check:html-structure — ok, ${files.length} pages, ${total} known violations on ` +
      `${Object.keys(counts).length} pages (none new).`,
  );
  if (improved.length) {
    console.log(
      `  ${improved.length} page(s) are now below their baseline — run with --update and commit it:\n    ` +
        improved.slice(0, 10).join("\n    "),
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
