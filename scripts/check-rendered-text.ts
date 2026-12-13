/**
 * No word glued to the value before it in rendered text.
 *
 * WHY
 * The source said `{guide.countryName} etiquette: dos and don&rsquo;ts`; the
 * page said "Franceetiquette". When a JSX text run spans several lines and
 * carries an HTML entity, this build drops the space that follows an
 * expression — and an expression at the end of a line drops the line break,
 * which is plain JSX. Nothing in the source looks wrong, so it shipped: the
 * 2026-09-29 scan found "216corridors" on /methodology, "198corridors" on
 * /sendscore, "17providers" on /transfer-cost-by-amount, "89less reaching the
 * recipient" on /provider-consistency, "$1,000across" on a guide, and three
 * on every /travel page. Write `{value}{" "}word` where a space must survive.
 *
 * What is asserted: in the prerendered HTML (scripts removed), no React text
 * boundary `<!-- -->` sits between a word or number and a lowercase word —
 * "France<!-- -->etiquette". Units written straight after a number (27pp,
 * 17th, 3x) are allowed. And no heading (h1–h6) whose extracted text glues a
 * word to "(" — "Pakistan(SAR → PKR)" (2026-10-08, every corridor H1).
 * And no literal "—" in visible text: JSX text does not decode a JS
 * escape, so `fees together — and` printed the backslash on the homepage
 * hero, four guide cards, /contact and /methodology ("₹82,500.00")
 * after a bot rewrote the characters as escapes (Okara #77, #82, #114,
 * 2026-10-15/16). Inside a JS string the escape is fine; in text, type the
 * character.
 * And no lowercase word glued to "→" across a React text boundary —
 * "Read full review<!-- -->→" (52 cards on /companies, "Check Airalo→" on
 * /travel, "Find IBAN formats by country→" on /swift-codes; 2026-12-12 axe
 * crawl): `{t("readFullReview")} &rarr;` at the end of a line is the same
 * dropped space. Currency pairs ("USD<!-- -->→<!-- -->INR") are capitals and
 * stay allowed.
 *
 * Usage: npx tsx scripts/check-rendered-text.ts   (needs a build; postbuild)
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "..", ".next/server/app/en");
if (!existsSync(APP)) {
  console.error("check:rendered-text needs a build first — run `npm run build`.");
  process.exit(1);
}

/** Suffixes that belong on the number: 27pp, 17th, 2nd, 3x, 5bps, and the rate board's "4src". */
const UNITS = /^(?:pp|th|st|nd|rd|x|bps?|k|m|bn|src)\b/;

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith(".html")) out.push(p);
  }
  return out;
}

const byText = new Map<string, { pages: number; example: string }>();
/**
 * A word glued to "(" inside a heading. The corridor H1 printed "Send money
 * from Saudi Arabia to Pakistan(SAR → PKR)" on every corridor page until
 * 2026-10-08: the pair sat in a display:block <span> with no space before it,
 * so it looked right and read wrong to crawlers, screen readers and
 * copy-paste. Heading text is joined the way a text extractor joins it (tags
 * dropped, <br> as a space). Plural markers — "provider(s)", "bank(es)" — are
 * not glue.
 */
const headingGlue = new Map<string, { pages: number; example: string }>();
/** A JS escape printed as text: "—", "₹". Keyed by the escape. */
const literalEscapes = new Map<string, { pages: number; example: string }>();
/**
 * A lowercase word glued to "→" across a text boundary: "review<!-- -->→".
 * Only a word ending in a lowercase letter counts, so a currency pair rendered
 * from two values ("USD<!-- -->→<!-- -->INR", every corridor page) passes.
 * Keyed by the word, like `byText`.
 */
const arrowGlue = new Map<string, { pages: number; example: string }>();
// The homepage is built beside the locale folder, as en.html.
const HOME = `${APP}.html`;
for (const file of [...(existsSync(HOME) ? [HOME] : []), ...walk(APP)]) {
  const html = readFileSync(file, "utf8").replace(/<script[\s\S]*?<\/script>/g, "");
  const visible = html.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ");
  const seen = new Set<string>();
  for (const m of visible.matchAll(/\\u[0-9a-fA-F]{4}/g)) {
    const key = m[0].toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const at = m.index ?? 0;
    const hit = literalEscapes.get(key) ?? {
      pages: 0,
      example: `${file === HOME ? "/" : file.slice(APP.length)}: …${visible.slice(Math.max(0, at - 30), at + 20).replace(/\s+/g, " ").trim()}…`,
    };
    hit.pages++;
    literalEscapes.set(key, hit);
  }
  for (const m of html.matchAll(/([A-Za-z]{2,}|\d)<!-- -->([a-z]{2,}[^<]{0,30})/g)) {
    if (/^\d$/.test(m[1]) && UNITS.test(m[2])) continue;
    const key = m[2].slice(0, 24);
    const hit = byText.get(key) ?? { pages: 0, example: `${file.slice(APP.length)}: …${m[1]}${m[2]}…` };
    hit.pages++;
    byText.set(key, hit);
  }
  const arrowsSeen = new Set<string>();
  for (const m of html.matchAll(/([A-Za-z]*[a-z])<!-- -->→/g)) {
    const key = m[1].slice(-24);
    if (arrowsSeen.has(key)) continue;
    arrowsSeen.add(key);
    const at = m.index ?? 0;
    const hit = arrowGlue.get(key) ?? {
      pages: 0,
      example: `${file === HOME ? "/" : file.slice(APP.length)}: …${html
        .slice(Math.max(0, at - 160), at + m[0].length)
        .replace(/^[^<]*>/, "")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(-50)}`,
    };
    hit.pages++;
    arrowGlue.set(key, hit);
  }
  for (const h of html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)) {
    const text = h[2].replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ");
    for (const g of text.matchAll(/([A-Za-z]{2,})\(([^)]{0,40})\)/g)) {
      if (/^(?:s|es)$/i.test(g[2])) continue;
      // SWIFT registry names print verbatim in capitals ("AGRANI BANK,RAMNA
      // BRANCH,DHAKA(PHAKA)") — the registry's own spelling, not template glue.
      if (!/[a-z]/.test(text)) continue;
      const key = `${g[1]}(${g[2]})`.replace(/\s+/g, " ").slice(0, 40);
      // One entry per template shape: the words either side vary per page.
      const shape = key.replace(/[A-Za-z]+\(/, "…(").replace(/[A-Z]{3}/g, "XXX");
      const hit = headingGlue.get(shape) ?? { pages: 0, example: `${file.slice(APP.length)}: <h${h[1]}> …${key}…` };
      hit.pages++;
      headingGlue.set(shape, hit);
    }
  }
}

if (headingGlue.size) {
  console.error(`check:rendered-text — ${headingGlue.size} heading(s) with a word glued to "(":`);
  for (const [, { pages, example }] of [...headingGlue].sort((a, b) => b[1].pages - a[1].pages).slice(0, 30)) {
    console.error(`  ${String(pages).padStart(4)} page(s)  ${example}`);
  }
  console.error('\n  Put {" "} before the bracketed element in the JSX — see the note in this script.');
  process.exitCode = 1;
}

if (literalEscapes.size) {
  console.error(`check:rendered-text — ${literalEscapes.size} JS escape(s) printed as visible text:`);
  for (const [, { pages, example }] of [...literalEscapes].sort((a, b) => b[1].pages - a[1].pages).slice(0, 30)) {
    console.error(`  ${String(pages).padStart(4)} page(s)  ${example}`);
  }
  console.error("\n  JSX text does not decode \\uXXXX — type the character (—, →, ’) instead.");
  process.exitCode = 1;
}

if (arrowGlue.size) {
  console.error(`check:rendered-text — ${arrowGlue.size} word(s) glued to "→":`);
  for (const [, { pages, example }] of [...arrowGlue].sort((a, b) => b[1].pages - a[1].pages).slice(0, 30)) {
    console.error(`  ${String(pages).padStart(4)} page(s)  ${example}`);
  }
  console.error('\n  Write `{value}{" "}→` in the JSX, with the character, not `&rarr;` — see the note at the top of this script.');
  process.exitCode = 1;
}

if (byText.size) {
  console.error(`check:rendered-text — ${byText.size} word(s) glued to the value before them:`);
  for (const [, { pages, example }] of [...byText].sort((a, b) => b[1].pages - a[1].pages).slice(0, 30)) {
    console.error(`  ${String(pages).padStart(4)} page(s)  ${example}`);
  }
  console.error('\n  Write `{value}{" "}word` in the JSX — see the note at the top of this script.');
  process.exit(1);
}
if (process.exitCode) process.exit(process.exitCode);
console.log('check:rendered-text ok — no word glued to the value before it or to "→", no heading glued to "(", no literal \\u escape');
