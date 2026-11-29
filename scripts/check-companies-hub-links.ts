/**
 * The /companies hub must be able to link every provider card it renders.
 *
 * WHY THIS EXISTS
 * /companies is a Google-eligible page; each /companies/<slug> review is
 * Bing-only. Rule 14 therefore gates the cards' links to the Option-A allowlist
 * HUB_CHILD_LINKS["/companies"] in link-eligibility.ts. The hub renders a card
 * for every listableProviders() provider, but the allowlist was hand-kept and
 * drifted: on 2026-11-29 it held 12 entries while the grid showed 53, so 41
 * cards rendered as dead plain text (EligibleLink degrades a non-eligible link
 * to a <span>). Nothing caught it until a reader reported the dead links.
 *
 * This guard fails the build when the two drift, in either direction:
 *   - a provider the hub lists but the allowlist omits  -> a dead card
 *   - an allowlist entry no provider lists any more      -> a stale pair the
 *     checker would still accept
 * Keep HUB_CHILD_LINKS["/companies"] equal to the hub's rendered providers.
 */
import { listableProviders } from "../src/data/providers";
import { HUB_CHILD_LINKS } from "../src/lib/link-eligibility";

const listed = new Set(listableProviders().map((p) => `/companies/${p.slug}`));
const allow = new Set(HUB_CHILD_LINKS["/companies"] ?? []);

const missing = [...listed].filter((h) => !allow.has(h)).sort();
const stale = [...allow].filter((h) => !listed.has(h)).sort();

if (missing.length || stale.length) {
  console.error("check:companies-hub-links FAILED — HUB_CHILD_LINKS[\"/companies\"] is out of step with the /companies grid.");
  if (missing.length) {
    console.error(`\n  ${missing.length} provider card(s) the hub renders but cannot link (dead plain text). Add to HUB_CHILD_LINKS["/companies"]:`);
    for (const h of missing) console.error(`    ${h}`);
  }
  if (stale.length) {
    console.error(`\n  ${stale.length} allowlist entry(ies) no provider lists any more. Remove from HUB_CHILD_LINKS["/companies"]:`);
    for (const h of stale) console.error(`    ${h}`);
  }
  process.exit(1);
}

console.log(`check:companies-hub-links ok — all ${listed.size} /companies cards are linkable, no stale entries.`);
