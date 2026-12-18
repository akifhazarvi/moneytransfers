/**
 * No unmeasured superlative, score or hand-typed rating in content.
 *
 * WHY
 * The site's claim to be worth reading is that its comparisons are measured.
 * The content generated in March 2026 was written as if they were not: 38
 * "Best Overall" labels, "consistently the cheapest" on routes where the
 * provider named led a minority of days, an "editor rating: 8.5/10" nothing
 * computes, Trustpilot scores typed by hand that drift from the scrape beside
 * them, and "0.42% avg markup" for a provider we measure at a 0.74% median.
 * Every existing guard passed them — check:assets only fails an unresolved
 * `{{`, check:rankings is not a gate. This one is (prebuild).
 *
 * HARD RULES — zero tolerance, the build fails on any hit:
 *   score           "8.5/10". No code on this site computes a /10 score.
 *   best-overall    "Best Overall". Nothing measures "overall"; say what the
 *                   provider is measured on, or label the pick "Editor's pick".
 *   always-cheapest "consistently / always / almost always the cheapest".
 *                   Negations ("not always the cheapest") are fine. Use
 *                   {{CORRIDOR_LEADER:FROM:TO}} or {{LEADS_SHORT:slug}}.
 *   cheapest-most   "cheapest for most corridors / people / currencies", and
 *                   "for most corridors … X is cheapest".
 *   leader-typed    "leads the most corridors", "more corridors than any other
 *                   provider" with a typed subject. The leader changes (Wise →
 *                   TapTap Send, 2026-10-03). Use {{TOP_LEADER}} / {{TOP_LEADS}}
 *                   or {{LEAD_RANK:slug}}.
 *   best-most       "the best EUR rates for most corridors", "best value for
 *                   most transfers" — cheapest-most without the word.
 *   consistently-best "consistently offer the best rates", "consistently ranks
 *                   highest", "consistently rated #1". Use {{CORRIDOR_LEADER:…}}.
 *   cheapest-label  a table row labelled "Cheapest …" beside a named provider.
 *   uk-sepa         "the UK is no longer part of SEPA" — false: the EPC kept the UK in
 *                   SEPA after Brexit, as a non-EEA member (BIC + payer address needed).
 *   fscs-limit      "FSCS protects deposits up to £85,000" — the limit has been
 *                   £120,000 since 1 December 2025. The PSR's £85,000 APP-scam
 *                   reimbursement cap is a different figure and passes.
 *   trustpilot      "4.6/5 Trustpilot", "Trustpilot 4.6", and a label element
 *                   before the score ("<strong>Trustpilot:</strong> 4.3/5",
 *                   "<td>Trustpilot</td><td>4.6/5"), the form 12 typed scores
 *                   hid in until 2026-11-15. Use {{TRUSTPILOT:slug}}.
 *   avg-markup      "0.42% avg markup". Use {{AVG_MARKUP_PCT:slug}} (a median).
 *   licence         any NC / SA / ND Creative Commons licence. Everything we
 *                   publish is CC BY 4.0, so a citation's terms are never in doubt.
 *   winrate-unlabelled  {{WINRATE:slug}} not worded as days. It is the share of
 *                   contested days won, not the share of {{LED}}'s corridors —
 *                   "led 23 of 97 … a 21.7% win rate" (23/97 = 23.7%). Beside a
 *                   corridor count use {{LEADRATE:slug}}.
 *
 * RATCHET — legacy debt that may shrink but never grow (scripts/claims-baseline.json):
 *   markup-figure   hand-typed markup figures in prose: "within 0.5–1% of the
 *                   mid-market rate", "a 2–4% markup", "a markup of 3–5%". Hundreds sit in the
 *                   March corridor descriptions; rewriting them in bulk is
 *                   the duplication risk the corridor rules forbid. New
 *                   content must use {{MARKUP:…}}, {{AVG_MARKUP_PCT:…}} or
 *                   {{BANK_MEDIAN}}. Lower the baseline when you fix some:
 *                   `npx tsx scripts/check-claims.ts --update-baseline`.
 *   invented-example table cells marked "(example)" holding made-up payouts.
 *   zero-markup     "0% markup", "zero exchange rate markup", "no markup" as our
 *                   fact. It is a provider's description of its own pricing
 *                   (we measure Wise at a 0.32% median): "Wise says…" passes.
 *   provider-best-rate "Wise offers the best KRW rates", "Instarem often has the
 *                   most competitive SGD/BDT rates" — a provider crowned on a
 *                   route by hand. Use {{CORRIDOR_LEADER:FROM:TO}}.
 *   head-to-head    "Lemfi now leads Wise for UK-to-Nigeria", "Instarem beats
 *                   Wise on AUD→INR": one provider beating another, typed.
 *                   Use {{CHEAPER:a:b:FROM:TO:AMT}} / {{RECEIVE_DIFF:…}} or
 *                   {{CORRIDOR_LEADER_SHORT:FROM:TO}}.
 *
 * Scope: src/**\/*.ts(x) except scraped data, comment lines, and
 * ai-prompt-benchmark.ts (prompts we send to AI assistants, not page copy);
 * and messages/*.json — the i18n catalogue holds the homepage FAQ, and went
 * unscanned until 2026-09-29, when "Wise consistently ranks highest" was
 * found in it by an outside audit rather than by this check.
 *
 * BUILT PASS (--built, postbuild): a corridor page that holds ONE estimate
 * ("…is the only estimate we hold…") must not be titled "Cheapest" or "Best" —
 * one quote cannot be the cheapest of anything (round-2 brief item 2.1). Nor
 * may one pricing fewer than MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE (3) providers,
 * read from the page's data-compared-providers (round-3 brief §4.3).
 *
 * Usage: npx tsx scripts/check-claims.ts [--list] [--update-baseline] [--built]
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE, SUPERLATIVE_TITLE } from "../src/lib/corridor-title-claims";

const ROOT = join(__dirname, "..");
const SRC = join(ROOT, "src");
const MESSAGES = join(ROOT, "messages");
const BASELINE = join(__dirname, "claims-baseline.json");
const SKIP_FILES = new Set(["ai-prompt-benchmark.ts"]);

interface Rule {
  id: string;
  re: RegExp;
  /** Return true to ignore a match, given the text before it on the line. */
  allow?: (before: string, match: string, after: string) => boolean;
}

const NEGATED = /\b(?:not|never|isn['’]t|aren['’]t|don['’]t|doesn['’]t|assuming (?:any )?(?:one )?(?:provider )?(?:is )?)\s*(?:\w+\s+){0,2}$/i;
// "No single provider has the best rate on most corridors" denies the claim.
const NO_SINGLE = /\bno (?:single )?(?:provider|app|service)\b[^.]*$/i;

const HARD: Rule[] = [
  { id: "score", re: /(?<![\d.$£€/-])\b\d{1,2}(?:\.\d)?\s?\/\s?10\b(?![\d/])/g },
  { id: "best-overall", re: /\bbest[- ]overall\b/gi },
  {
    id: "always-cheapest",
    re: /\b(?:almost\s+always|consistently|always|reliably|invariably)\s+(?:the\s+)?(?:cheapest|lowest[- ]cost)\b/gi,
    // "not always the cheapest", "Is Wise always the cheapest of these four?"
    allow: (before, _m, after) => NEGATED.test(before) || /^\s*[^.!]*\?/.test(after) && /\b(?:is|are)\s+\w+\s*$/i.test(before),
  },
  // Also the inverted order: "For most corridors and amounts above $500, Wise
  // is cheapest" (India hub FAQ, 2026-10-18).
  { id: "cheapest-most", re: /\bcheapest\s+(?:option\s+|provider\s+|choice\s+)?(?:for|on|in|across)\s+(?:most|the majority)\b|\b(?:for|on|in|across)\s+(?:most|the majority of)\s+(?:corridors|routes|transfers)\b[^.]{0,80}?\b(?:is|are)\s+(?:the\s+)?cheapest\b/gi },
  // Who leads the most corridors changes with the data: TapTap Send overtook
  // Wise on 2026-10-03, and two guides kept saying "Wise leads more corridors
  // than any other provider" — one beside TapTap's larger, live count, which it
  // called "second only to Wise". Name the leader with {{TOP_LEADER}} and a
  // rank with {{LEAD_RANK:slug}}; a computed subject (`{TOP_LEADER.providerName}
  // leads the most corridors`, `{{TOP_LEADER}} …`) passes.
  // Also one provider's own count declared the top: "Wise is cheapest on
  // {{LEADS:wise}} — more than any other single provider" stood in the quick
  // answer of /guides/cheapest-way-to-send-money-internationally (Copilot's 5th
  // most-cited page) until 2026-12-07, two months after TapTap Send overtook.
  // {{LEAD_RANK:slug}} says where that count ranks.
  {
    id: "leader-typed",
    re: /\b(?:leads?|led|wins?|won)\s+(?:on\s+)?the\s+most\s+corridors\b|\bmore\s+corridors\s+than\s+any(?:one|\s+other)?\b|\{\{LEADS(?:_SHORT)?:[a-z0-9-]+\}\}[^.]{0,40}?\bmore\s+than\s+any(?:one|\s+other)?\b/gi,
    allow: (before) => NEGATED.test(before) || /\}\s*$/.test(before),
  },
  // The same claim without the word "cheapest". Six country FAQs said "Wise
  // offers the best EUR/AUD/CAD/NZD rates for most corridors" while their own
  // route's leader was someone else — USD→EUR: InstaReM, 89 of 91 days
  // (2026-09-29). "No single provider has the best rate on most corridors" is fine.
  {
    id: "best-most",
    re: /\bbest\s+(?:[A-Z]{3}\s+)?(?:exchange\s+|FX\s+)?(?:rates?|value|choice|option|deal)\s+(?:for|on|in|across)\s+(?:most|the majority)\b/gi,
    allow: (before) => NEGATED.test(before) || NO_SINGLE.test(before),
  },
  // "consistently offer the best rates", "consistently ranks highest",
  // "consistently rated #1": a standing lead nothing measured — the homepage
  // FAQ said it of Wise, a Sri Lanka FAQ of three providers that led none of it.
  // Widened 2026-11-15: "consistently offer the lowest total cost" (the FAQ of
  // /guides/cheapest-way-to-send-money-internationally, Copilot's 5th most-cited
  // page), "consistently delivers the lowest total cost", "consistently offer the
  // best total value" and "… the lowest fees" all slipped past the verb and noun
  // lists. Eight such sentences were fixed the same day.
  {
    id: "consistently-best",
    re: /\b(?:consistently|always|reliably|invariably)\s+(?:(?:offers?|gives?|has|have|gets?|provides?|delivers?)\s+)?(?:the\s+)?(?:best|highest|top|tightest|lowest|most\s+competitive)\s+(?:[A-Z]{3}(?:\/[A-Z]{3})?\s+)?(?:total\s+)?(?:rates?|exchange\s+rates?|value|deal|payouts?|spreads?|(?:exchange\s+rate\s+)?margins?|fees?|costs?|prices?)\b|\b(?:consistently|always|reliably|invariably)\s+(?:ranks?|rated|scores?)\s+(?:the\s+|as\s+)?(?:highest|top|first|best|#1|among)\b/gi,
    // "compare who consistently gives the best deal" asks; it does not claim.
    allow: (before) => NEGATED.test(before) || /\b(?:who|which(?:\s+\w+)?)\s*$/i.test(before),
  },
  // "…$0 fees on smaller transfers, making them the cheapest option", "uses the
  // mid-market rate with a small fee, making it cheapest for amounts over $500":
  // a superlative derived from a premise, never from a measurement. Name the
  // measured leader ({{BEST_PROVIDER:…}}, {{CORRIDOR_LEADER:…}}) instead.
  { id: "making-cheapest", re: /\bmaking\s+(?:it|them|this|these)\s+(?:the\s+)?cheapest\b/gi },
  // A quick-pick table row that crowns a provider "Cheapest …" by hand. Wise
  // was labelled "Cheapest (US → UK)" where InstaReM led USD→GBP on 91 of 91
  // days. Live tokens ({{BEST_PROVIDER:…}}) are fine — they are not typed.
  { id: "cheapest-label", re: /<td>\s*<strong>\s*Cheapest\b[^<]*<\/strong>\s*<\/td>\s*<td>\s*<a href="\/companies\/|<td>\s*Cheapest total cost\s*<\/td>/gi },
  // The UK stayed in SEPA's geographical scope after Brexit (EPC Board
  // decision, 7 March 2019); it counts as non-EEA, so euro payments need the
  // BIC and the payer's address. ~30 passages said it had left (2026-09-29).
  {
    id: "uk-sepa",
    // 2026-12-13: two more forms had slipped past — "UK banks no longer have
    // SEPA access" and "Post-Brexit, GBP-to-EUR transfers can't use SEPA".
    re: /\b(?:UK|United Kingdom|British)\b[^.]{0,40}\b(?:no longer (?:a member of |part of |in )(?:the )?SEPA|no longer (?:have|has) (?:direct )?SEPA|left SEPA|lost (?:direct )?SEPA)|\bnot eligible for SEPA\b|\b(?:post|after|since)[- ]Brexit\b[^.]{0,60}\b(?:can(?:'|’|no)t|cannot|no longer|lost|left)\b[^.]{0,20}\bSEPA\b/gi,
    allow: (before) => /incorrectly/i.test(before),
  },
  // The FSCS deposit limit rose from £85,000 to £120,000 on 1 December 2025
  // (fscs.org.uk). Ten passages still said £85,000 on 2026-10-23, among them
  // two FAQs and the Chase vs Revolut table. "rose from £85,000" passes.
  {
    id: "fscs-limit",
    re: /\bFSCS\b[^.]{0,80}?(?:£|\\u00a3)85,?000|(?:£|\\u00a3)85,?000[^.]{0,40}\bFSCS\b|\bdeposit (?:protection|guarantee|insurance)\b[^.]{0,40}(?:£|\\u00a3)85,?000/gi,
    allow: (_before, m) => /\b(?:rose|raised|increased|until|before|was)\b/i.test(m),
  },
  // The third alternative: a label element closing between "Trustpilot" and an
  // N.N/5 score. The second alternative stops at "<", so "Trustpilot score</strong>:
  // Remitly 4.6/5" (the Wise vs Remitly guide, live) and seven provider reviews and
  // four comparison tables passed while their scores drifted up to 0.8 from the scrape.
  { id: "trustpilot", re: /\b\d\.\d\s*\/\s*5\s*(?:\(|on\s+)?Trustpilot|Trustpilot(?:\s+(?:rating|score))?[^.<\d{]{0,40}\d\.\d\b|Trustpilot(?:\s+(?:rating|score))?\s*:?\s*<\/(?:strong|b|em|th|td|dt|span|label)>\s*(?:<t[dh][^>]*>|<dd[^>]*>)?[^.<\d{]{0,40}\d\.\d\s*\/\s*5\b/gi , allow: (_b, m) => /\b(?:below|above|under|over)\b/i.test(m) },
  { id: "avg-markup", re: /\d+(?:\.\d+)?%\s*(?:avg|average)\.?\s+mark-?up|\b(?:avg|average)\s+mark-?up\s+(?:of\s+)?(?:about\s+|~)?\d/gi },
  // One licence for everything we publish — content, datasets, API output:
  // CC BY 4.0 (owner decision, 2026-09-29). /for-ai, llms.txt and /api/ai said
  // CC BY while /research and six Dataset schemas said CC BY-NC-SA, a Mar 19
  // fix for a GSC "missing license" warning that later pages copied. NC deters
  // the commercial newsrooms and AI companies we want citing the data.
  { id: "licence", re: /creativecommons\.org\/licenses\/by-(?:nc|sa|nd)\b|\bCC[- ]BY[- ](?:NC|SA|ND)\b/gi },
  // {{WINRATE}} is the share of contested DAYS won, not the share of the
  // corridors {{LED}} prints. "Wise led 23 of 97 … a 21.7% win rate" read as
  // 23/97 (= 23.7%) on /companies/wise until 2026-10-08 (round-3 brief §4.3).
  // Beside a corridor count use {{LEADRATE}}; WINRATE must name its days.
  {
    id: "winrate-unlabelled",
    re: /\{\{WINRATE:[a-z0-9-]+\}\}/g,
    allow: (before, _m, after) => /\bdays?\b/i.test(after.slice(0, 50)) || /\bdays?\b[^.]{0,40}$/i.test(before),
  },
  // `|| "1-3 business days"`: a delivery time invented for any quote whose
  // source published none — 6% of the comparison's quotes at $1,000 until
  // 2026-10-09. Fall back to SPEED_NOT_PUBLISHED (src/lib/delivery-labels.ts).
  { id: "speed-fallback", re: /\|\|\s*"\d+\s*-\s*\d+\s+(?:business\s+)?days"/g },
];

// Providers as content names them, case as written ("Lemfi" is legacy copy).
const H2H_NAMES =
  "Wise|Remitly|LemFi|Lemfi|TapTap(?:\\s+Send)?|Instarem|InstaReM|WorldRemit|Western\\s+Union|MoneyGram|Ria|Xoom|OFX|Paysend|TransferGo|Sendwave|Revolut|XE|Xe|CurrencyFair|Atlantic\\s+Money|Panda\\s?Remit|Mukuru|NALA|Nala|SkyRemit|Skrill|PayPal";

const RATCHET: Rule[] = [
  // "95% of transfers delivered in under 3 minutes": a provider's speed
  // statistic stated as our fact. TapTap Send and Wise do publish such figures
  // (self-reported, dated), so the fix is attribution with a linked source,
  // as in /guides/fastest-way-to-send-money-internationally — a link within
  // the sentence passes. ~35 unattributed copies pre-date the rule (2026-10-09).
  {
    id: "speed-statistic",
    re: /\b\d{1,3}%\s+of\s+(?:its\s+|their\s+|all\s+)?(?:transfers|transactions|payments)\b[^.<]{0,60}?\b(?:minutes?|seconds?|instant(?:ly)?|hours?)\b/gi,
    allow: (_b, _m, after) => /<a href=\\?"https?:\/\//.test(after),
  },
  // "₦2,050,000 (example)": invented figures in a table dressed as a comparison.
  // Replace with {{QUOTE_TABLE:…}} or {{BEST_PROVIDER:…}}/{{BEST_RECEIVE:…}}.
  { id: "invented-example", re: /\(example\)<\/td>/g },
  // "Wise offers the best KRW rates", "Instarem often has the most competitive
  // SGD/BDT rates": a named provider crowned on a route, unmeasured. ~30 sit in
  // the March country and corridor copy; the absolute forms ("consistently …")
  // are HARD above. Replace with {{CORRIDOR_LEADER:…}} as you touch them.
  // Questions ("Which provider has the best rate?") and generic subjects
  // ("a platform that offers the best rate for GBP-to-INR") are not claims.
  // Widened 2026-12-18: a pair written "GBP→NGN" or "AED to PKR" went unseen
  // ("Lemfi and TapTap Send offer the best GBP→NGN rates", a guide FAQ, with
  // LemFi 9th of 13 on £1,000); one legacy copy joined the baseline.
  {
    id: "provider-best-rate",
    re: /\b(?:offers?|provides?|gives?|has|have)\s+(?:the\s+)?(?:best|tightest|most\s+competitive)\s+(?:[A-Z]{3}(?:\s*(?:\/|→|to)\s*[A-Z]{3})?\s+)?(?:exchange\s+rates?|rates?|spreads?|(?:exchange\s+rate\s+)?margins?)\b/gi,
    allow: (before, _m, after) =>
      /^[^.!]*\?/.test(after) ||
      NEGATED.test(before) ||
      NO_SINGLE.test(before) ||
      /\b(?:which|who|whichever|what|that|some|any)\s+(?:\w+\s+){0,2}(?:(?:often|usually|typically|tends? to)\s+)?$/i.test(before),
  },
  // "Lemfi now leads Wise for UK-to-Nigeria on most amounts", typed on July
  // data, was still the excerpt and description of
  // /guides/best-apps-send-money-uk-to-nigeria-2026 on 2026-12-18, when LemFi
  // paid 9th of 13 on £1,000 and Wise 6th; a citable passage said "Lemfi beats
  // everyone on GBP→NGN" and "Instarem beats Wise on AUD→INR" (Instarem
  // suspended since 2026-12-03). Who beats whom on a route is data. A token or
  // an ISO date in the same sentence passes ("overtook Wise … on 2026-10-03").
  // Feature comparisons ("XE beats Revolut for forward contracts") count until
  // reworded.
  {
    id: "head-to-head",
    re: new RegExp(
      `\\b(?:${H2H_NAMES})(?:'s)?\\s+(?:now\\s+|currently\\s+|often\\s+|usually\\s+|typically\\s+|generally\\s+|regularly\\s+|still\\s+)?(?:leads|edges(?:\\s+out)?|beats|overtook|overtakes|outperforms|outprices|undercuts|tops)\\s+(?:the\\s+)?(?:${H2H_NAMES}|everyone|every\\s+other\\s+provider|all\\s+(?:other\\s+)?providers|the\\s+(?:field|rest))\\b`,
      "g",
    ),
    allow: (_b, _m, after) => /\{\{|\b20\d\d-\d\d-\d\d\b/.test(after.split(/[.!?]/)[0]),
  },
  // Both word orders. Until 2026-10-16 only "3–5% markup" counted, so "a markup
  // of 3–5%" and "markup (…, usually 0.3%–4%)" went unseen — and rewording one
  // into the other (Okara PR #81, homepage FAQ) failed the build as a "new"
  // figure. The reverse order stays inside one sentence (no "." or digit
  // between "markup" and the range).
  // "Wise uses the real mid-market rate with 0% markup" stated as our finding.
  // It is the provider's description of its own pricing; against our
  // mid-market snapshot we measure Wise at a 0.32% median (2026-10-18), and
  // /guides/best-money-transfer-apps printed "zero exchange rate markup" under
  // its own "Measured markup" line. Attribute it ("Wise says…") and pair it
  // with {{AVG_MARKUP_PCT:slug}}. ~300 copies pre-date the rule.
  {
    id: "zero-markup",
    re: /\b(?:0\s?%|zero)\s+(?:exchange[- ]rate\s+|FX\s+)?mark-?ups?\b|\bno\s+(?:exchange[- ]rate\s+|FX\s+)?mark-?ups?\b|\bmark-?up[- ]free\b/gi,
    allow: (before) =>
      NEGATED.test(before) ||
      /\b(?:says?|said|claims?|advertis\w*|promis\w*|according to|own account)\b[^.]{0,100}$/i.test(before),
  },
  {
    id: "markup-figure",
    re: /within\s+(?:about\s+|roughly\s+|~)?\d+(?:\.\d+)?\s*%?(?:\s*[–-]\s*\d+(?:\.\d+)?\s*)?%\s+of\s+(?:the\s+)?(?:mid-market|interbank|real)|\b\d+(?:\.\d+)?\s*%?\s*[–-]\s*\d+(?:\.\d+)?\s*%\s*(?:(?:exchange[- ])?rate\s+|FX\s+)?mark-?ups?\b|\bmark-?ups?\b[^.%\d]{0,80}?\b\d+(?:\.\d+)?\s*%?\s*[–-]\s*\d+(?:\.\d+)?\s*%/gi,
  },
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (p.includes(join("data", "scraped"))) continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name) && !SKIP_FILES.has(name)) out.push(p);
  }
  return out;
}

interface Hit { rule: string; file: string; line: number; text: string }
const hits: Hit[] = [];
const files = [
  ...walk(SRC),
  ...readdirSync(MESSAGES).filter((n) => n.endsWith(".json")).map((n) => join(MESSAGES, n)),
];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    const t = line.trimStart();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("{/*")) return;
    for (const rule of [...HARD, ...RATCHET]) {
      for (const m of line.matchAll(rule.re)) {
        const at = m.index ?? 0;
        const before = line.slice(Math.max(0, at - 60), at);
        const after = line.slice(at + m[0].length, at + m[0].length + 80);
        if (rule.allow?.(before, m[0], after)) continue;
        hits.push({ rule: rule.id, file: file.slice(ROOT.length + 1), line: i + 1, text: `${before}[${m[0]}]${after}`.replace(/\s+/g, " ") });
      }
    }
  });
}

// Built pass: single-estimate corridor pages titled as a ranking.
if (process.argv.includes("--built")) {
  const DIR = join(ROOT, ".next/server/app/en/send-money");
  if (!existsSync(DIR)) {
    console.error("check:claims --built needs a build first — run `npm run build`.");
    process.exit(1);
  }
  for (const f of readdirSync(DIR).filter((n) => n.endsWith(".html"))) {
    const html = readFileSync(join(DIR, f), "utf8");
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    if (html.includes("only estimate we hold") && SUPERLATIVE_TITLE.test(title)) {
      hits.push({ rule: "single-estimate-title", file: `send-money/${f}`, line: 0, text: title });
    }
    // Round-3 brief §4.3: /send-money/aud-to-bdt kept "Cheapest Way…" with two
    // providers. The page stamps the count its title was resolved against.
    const compared = html.match(/data-compared-providers="(\d+)"/)?.[1];
    if (compared !== undefined && Number(compared) < MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE && SUPERLATIVE_TITLE.test(title)) {
      hits.push({ rule: "few-providers-title", file: `send-money/${f}`, line: 0, text: `${compared} provider(s): ${title}` });
    }
  }
  HARD.push({ id: "single-estimate-title", re: /$^/ }, { id: "few-providers-title", re: /$^/ });
}

const hard = hits.filter((h) => HARD.some((r) => r.id === h.rule));
const counts = Object.fromEntries(RATCHET.map((r) => [r.id, hits.filter((h) => h.rule === r.id).length]));

if (process.argv.includes("--update-baseline")) {
  writeFileSync(BASELINE, JSON.stringify(counts, null, 2) + "\n");
  console.log("check:claims — baseline written:", counts);
  process.exit(0);
}
const baseline: Record<string, number> = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};

if (process.argv.includes("--list")) {
  for (const h of hits) console.log(`${h.rule.padEnd(15)} ${h.file}:${h.line}  ${h.text}`);
}

const errors: string[] = [];
for (const h of hard) errors.push(`${h.rule}: ${h.file}:${h.line}  …${h.text}…`);
for (const [id, n] of Object.entries(counts)) {
  const max = baseline[id] ?? 0;
  if (n > max) errors.push(`${id}: ${n} hand-typed figures, baseline ${max} — new content must use a data token${id === "speed-statistic" ? " or link the provider's own source" : id === "zero-markup" ? ' — attribute it ("Wise says…") beside {{AVG_MARKUP_PCT:slug}}' : id === "head-to-head" ? " — write {{CHEAPER:a:b:FROM:TO:AMT}} or {{CORRIDOR_LEADER_SHORT:FROM:TO}}" : ""}`);
  else if (n < max) console.log(`check:claims — ${id} fell ${max} → ${n}; lower the baseline with --update-baseline`);
}

if (errors.length) {
  console.error(`check:claims — ${errors.length} unmeasured claim(s):`);
  for (const e of errors.slice(0, 60)) console.error(`  ${e}`);
  if (errors.length > 60) console.error(`  …and ${errors.length - 60} more (run with --list)`);
  console.error("\n  Say what we measured ({{TOKENS}} in src/lib/ratings-tokens.ts), or label an editorial pick as one. See CLAUDE.md → Strict rules.");
  process.exit(1);
}
console.log(`check:claims ok — no scores, "best overall", unmeasured "cheapest" or hand-typed ratings; ${Object.entries(counts).map(([k, v]) => `${k} ${v}/${baseline[k] ?? 0}`).join(", ")}`);
