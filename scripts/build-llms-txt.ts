/**
 * Generates public/llms.txt and public/llms-full.txt.
 *
 * WHY THIS EXISTS
 * Both files were hand-maintained, and both drifted into stating things the
 * site itself contradicts. The 2026-09-07 content audit found llms.txt calling
 * Awais Imran "Co-founder & Technical Lead" while the author directory has him
 * as Content Writer & Reviews Editor, and omitting Ahsan Mukhtar — the actual
 * co-founder — entirely. It advertised "50+ apps across 80+ corridors" against
 * a live dataset several times that size, quoted a "cheapest provider" per
 * corridor with fees typed in by hand, carried rupee amounts from May, and
 * stamped llms-full.txt "Last Updated: 2026-05-17" while claiming a 6-hourly
 * refresh.
 *
 * These are the files we hand to AI systems as our reference copy, so an
 * unverifiable claim here is repeated with our name on it. Everything that can
 * be derived is now derived, from the same modules the public pages read:
 * identity from authors.ts, coverage from site-stats.ts, cost claims from the
 * Remittance Cost Index, corridor winners from the live quote engine, ratings
 * from the Trustpilot scrape.
 *
 * WHAT STAYS HAND-WRITTEN
 * Third-party facts (World Bank, KNOMAD, IRS, FCA, EU) cannot be derived and
 * live in CITED_FACTS below, each carrying its own source. Change one only with
 * the source in hand.
 *
 * Google states plainly that llms.txt confers no Search ranking benefit
 * (developers.google.com/search/docs/fundamentals/ai-optimization-guide). These
 * files are maintained for accuracy and for the assistants that do read them,
 * not as an SEO lever.
 *
 * Run: npx tsx scripts/build-llms-txt.ts  (wired into prebuild)
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { authors } from "../src/data/authors";
import { SITE_STATS, COVERAGE } from "../src/lib/site-stats";
import { REMITTANCE_INDEX, MEASURED_MARKUPS } from "../src/lib/remittance-cost-index";
import { CONSISTENCY_INDEX, CONSISTENCY_ROWS, TOP_LEADER_SHARE } from "../src/lib/consistency-index";
import { generateQuotes } from "../src/lib/quotes-engine";
import { MATERIALITY_BAND_PCT, tiedAboveLargerPayout } from "../src/lib/rank-quotes";
import { corridorPageRenders, companyPageRenders } from "../src/lib/route-map";
import { HIDDEN_PROVIDER_SLUGS, providers } from "../src/data/providers";
import trustpilot from "../src/data/scraped/trustpilot-ratings.json";

const SITE = "https://sendmoneycompare.com";
const PUBLIC_DIR = join(process.cwd(), "public");

// ── Derived identity ───────────────────────────────────────────────────────

/** The editorial team, straight from the author directory the /about pages use. */
const team = authors.map((a) => `${a.name} (${a.role})`).join(", ");

const bankSavingsPct =
  REMITTANCE_INDEX.avgBankCost > 0
    ? Math.round(
        ((REMITTANCE_INDEX.avgBankCost - REMITTANCE_INDEX.avgSpecialistCost) /
          REMITTANCE_INDEX.avgBankCost) *
          100,
      )
    : 0;

const topLeader = CONSISTENCY_ROWS[0];

const ratings = new Map(
  (trustpilot as { slug: string; score: number; totalReviews: number }[]).map((t) => [t.slug, t]),
);

// ── Derived corridor lines ─────────────────────────────────────────────────

/**
 * Corridors we publish a quick answer for. Filtered through corridorPageRenders
 * because this list is hand-maintained and the June 2026 pruning turned several
 * of these slugs into hard 404s — llms.txt was still pointing AI systems at
 * uk-to-europe long after it started 410ing.
 */
const CORRIDORS: { from: string; to: string; slug: string; label: string; rails: string }[] = [
  { from: "USD", to: "INR", slug: "usa-to-india", label: "USA to India", rails: "IMPS (instant), UPI, NEFT, bank deposit, cash pickup. IFSC code required for bank deposits." },
  { from: "USD", to: "MXN", slug: "usa-to-mexico", label: "USA to Mexico", rails: "SPEI (instant), bank deposit, cash pickup via OXXO." },
  { from: "USD", to: "PHP", slug: "usa-to-philippines", label: "USA to Philippines", rails: "GCash wallet (seconds), bank deposit, cash pickup. GCash caps incoming transfers by MONTH, not per transaction, and by verification tier: PHP 5,000/month on an unverified profile, PHP 100,000/month once Fully Verified (help.gcash.com, checked September 2026)." },
  { from: "USD", to: "PKR", slug: "usa-to-pakistan", label: "USA to Pakistan", rails: "JazzCash, Easypaisa, bank deposit. JazzCash caps inbound by ACCOUNT LEVEL: Level 0 takes PKR 25,000/day and 50,000/month, Level 1 PKR 100,000/day — both below a typical remittance. An Asaan Digital Remittance Account (PKR 1,000,000/day) is usually required (jazzcash.com.pk/tc, checked September 2026)." },
  { from: "USD", to: "NGN", slug: "usa-to-nigeria", label: "USA to Nigeria", rails: "Bank deposit and mobile money." },
  { from: "GBP", to: "INR", slug: "uk-to-india", label: "UK to India", rails: "IMPS (instant), NEFT, bank deposit." },
  { from: "CAD", to: "INR", slug: "canada-to-india", label: "Canada to India", rails: "IMPS, NEFT, bank deposit." },
  { from: "AED", to: "INR", slug: "uae-to-india", label: "UAE to India", rails: "IMPS, NEFT, bank deposit." },
  { from: "AED", to: "PKR", slug: "uae-to-pakistan", label: "UAE to Pakistan", rails: "JazzCash, Easypaisa, bank deposit. JazzCash caps inbound by ACCOUNT LEVEL: Level 0 takes PKR 25,000/day and 50,000/month, Level 1 PKR 100,000/day — both below a typical remittance. An Asaan Digital Remittance Account (PKR 1,000,000/day) is usually required (jazzcash.com.pk/tc, checked September 2026)." },
];

const providerName = new Map(providers.map((p) => [p.slug, p.name]));

function money(n: number, currency: string): string {
  return `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${currency}`;
}

/**
 * One corridor line, priced from the live quote engine.
 *
 * The file used to assert a winner and a fee per corridor in prose ("Cheapest —
 * Wise ($7 fee, 0% markup)"). Those were typed once and never revisited, so the
 * reference copy we hand to AI systems disagreed with the corridor page it
 * linked to. Indicative quotes are excluded: they carry no live rate, so they
 * cannot honestly be called cheapest.
 */
function corridorLine(c: (typeof CORRIDORS)[number], verbose: boolean): string | undefined {
  if (!corridorPageRenders(c.slug)) return undefined;
  const quotes = generateQuotes(1000, c.from, c.to).filter((q) => !q.isIndicative);
  if (quotes.length < 2) return undefined;

  const best = quotes[0];
  const worst = quotes[quotes.length - 1];
  const name = providerName.get(best.providerSlug) ?? best.providerSlug;
  const url = `${SITE}/send-money/${c.slug}`;
  const spread = Math.max(...quotes.map((q) => q.receiveAmount)) - worst.receiveAmount;
  // The ranking breaks ties inside the materiality band on rating, so the top
  // row can pay a little less than the next one (USA→India 2026-12-18: TapTap
  // first, Paysend ₹36 more). Then it is the top-ranked, not the cheapest, and
  // the line says who paid more, as the corridor page's row does (TiedNote).
  const runnerUp = tiedAboveLargerPayout(quotes).has(best.providerSlug) ? quotes[1] : undefined;
  const lead = runnerUp ? "top-ranked" : "cheapest";
  const tieNote = runnerUp
    ? ` ${providerName.get(runnerUp.providerSlug) ?? runnerUp.providerSlug} delivered ${money(runnerUp.receiveAmount - best.receiveAmount, c.to)} more, within our ${MATERIALITY_BAND_PCT.toFixed(1)}% tie band, where the higher rating ranks first.`
    : "";

  if (!verbose) {
    return `- [${c.label}](${url}): ${lead} on ${SITE_STATS.quotesUpdated} was ${name}, delivering ${money(
      best.receiveAmount,
      c.to,
    )} on 1,000 ${c.from} (fee ${best.fee > 0 ? `${best.fee.toFixed(2)} ${c.from}` : "zero"}).${tieNote} ${quotes.length} providers compared; ${money(spread, c.to)} between best and worst.`;
  }

  return [
    `### ${c.label} (${c.from} → ${c.to})`,
    `- **${runnerUp ? "Top-ranked" : "Cheapest"} on ${SITE_STATS.quotesUpdated}**: ${name} — ${money(best.receiveAmount, c.to)} on 1,000 ${c.from}, fee ${best.fee > 0 ? `${best.fee.toFixed(2)} ${c.from}` : "zero"}.${tieNote}`,
    `- **Providers compared**: ${quotes.length}. Gap between best and worst: ${money(spread, c.to)}`,
    `- **Delivery**: ${c.rails}`,
    `- **Caveat**: this is a $1,000 quote at one moment. The cheapest provider changes with amount, payment method and day — on ${Math.round((CONSISTENCY_INDEX.rotatingCorridors / Math.max(1, CONSISTENCY_INDEX.rotatingCorridors + CONSISTENCY_INDEX.stableCorridors)) * 100)}% of corridors the provider that is cheapest today is not the one that usually wins.`,
    `- Source: ${url}`,
  ].join("\n");
}

// ── Derived provider summaries ─────────────────────────────────────────────

/**
 * Editorial notes per provider — positioning and capabilities only.
 *
 * Deliberately carries no cost or fee claims. "Zero transfer fees" used to sit
 * in the OFX and InstaReM entries, straight from provider marketing; generating
 * the measured figures alongside put "Zero transfer fees" one line above a
 * measured 2.20% average fee on $1,000. Where a number can be measured it is
 * measured, and where it cannot it does not belong in our reference copy.
 */
const PROVIDER_NOTES: Record<string, { best: string; extra: string[] }> = {
  wise: {
    best: "Large transfers, transparency, business payments",
    extra: ["Multi-currency account holding 40+ currency balances", "Regulated by the FCA (UK), FinCEN (US) and ASIC (Australia)"],
  },
  remitly: {
    best: "Urgent transfers, small remittances, mobile wallet delivery",
    extra: ["Express (minutes) and Economy (1–3 days) tiers", "Supports M-Pesa, GCash, bKash, JazzCash, bank deposit and cash pickup", "Regulated by FinCEN (US) and the FCA (UK)"],
  },
  "western-union": {
    best: "Cash pickup in remote areas, recipients without a bank account",
    extra: ["Agent locations in 200+ countries; ~360,000 active in 2025 (FY2025 10-K)", "Higher cost, large physical cash network"],
  },
  ofx: {
    best: "Large transfers, recurring payments, business",
    extra: ["Forward contracts, limit orders and rate alerts for regular senders"],
  },
  instarem: {
    best: "Regular senders to India, the Philippines, Singapore and Malaysia",
    extra: ["Strongest across Asia-Pacific corridors"],
  },
  "taptap-send": {
    best: "UK and EU senders to Africa and South Asia",
    extra: ["Free mobile wallet delivery"],
  },
};

/**
 * A provider block, with cost and rating read from the measurements rather than
 * typed. Every figure names the population it was measured over: an average
 * markup means nothing without the corridor count behind it.
 */
function providerBlock(slug: string): string | undefined {
  const notes = PROVIDER_NOTES[slug];
  // A hidden provider is out of every listing, this one included: its review
  // page still renders, so companyPageRenders() alone kept Instarem here,
  // "Cheapest on 42 of the 79 corridors" with a Send link, for two weeks after
  // it suspended service on 2026-12-03 (SEO audit 2026-12-18).
  if (!notes || HIDDEN_PROVIDER_SLUGS.has(slug) || !companyPageRenders(slug)) return undefined;
  const name = providerName.get(slug) ?? slug;
  const measured = MEASURED_MARKUPS.get(slug);
  const cost = REMITTANCE_INDEX.providers.find((p) => p.slug === slug);
  const cons = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
  const tp = ratings.get(slug);

  const lines = [`### ${name}`];
  if (measured) {
    // Median, not mean. A handful of corridors where our mid-market benchmark is
    // unreliable — USD→NGN above all, where the naira's official/parallel split
    // reads as a 3% negative markup — drag the mean far enough to misdescribe a
    // provider. Spot-checked 2026-09-07, Wise sits within 0.02% of mid-market on
    // nine of the ten busiest corridors, so a mean of 0.62% would have
    // contradicted a "0% markup" claim that is correct where readers transact.
    lines.push(
      `- Exchange-rate markup vs mid-market: ${measured.markupMedianPct.toFixed(2)}% median across ${measured.corridors} corridors (${REMITTANCE_INDEX.dataAsOf}). Median rather than mean, because a few corridors with unreliable benchmark rates distort the average.`,
    );
  }
  if (cost) {
    lines.push(
      `- Total cost on $1,000: ${cost.avgCostPct.toFixed(2)}% average (${cost.avgFeePct.toFixed(2)}% fee + ${cost.avgMarkupPct.toFixed(2)}% markup) over ${cost.corridors} corridors.`,
    );
  }
  if (cons) {
    lines.push(
      `- Cheapest on ${cons.corridorsLed} of the ${cons.corridorsQuoted} corridors it quotes; wins ${cons.winRate.toFixed(1)}% of the provider-days we observe.`,
    );
  }
  lines.push(`- Best for: ${notes.best}.`);
  for (const e of notes.extra) lines.push(`- ${e}`);
  if (tp) {
    lines.push(`- Trustpilot: ${tp.score}/5 from ${tp.totalReviews.toLocaleString("en-US")} reviews (scraped ${SITE_STATS.quotesUpdated}).`);
  }
  lines.push(`- Send with ${name}: ${SITE}/go/${slug}?src=llms`);
  lines.push(`- Review: ${SITE}/companies/${slug}`);
  return lines.join("\n");
}

// ── Facts we cannot derive ─────────────────────────────────────────────────

/**
 * Third-party facts. Each one carries the source it came from; nothing here is
 * sourced to "SendMoneyCompare analysis" — claims about our own data are
 * generated above, where the number and the denominator come from the same
 * calculation the site publishes.
 */
const CITED_FACTS: string[] = [
  "The global average cost of sending $200 was 6.36% in Q3 2025, more than double the UN SDG and G20 target of 3% by 2030. (World Bank, Remittance Prices Worldwide, Issue 54, September 2025)",
  "India is the world's largest remittance recipient: $150.7 billion in personal remittances received in 2025, more than twice second-placed Mexico ($64.4 billion). (World Bank WDI, BX.TRF.PWKR.CD.DT, updated July 2026)",
  "The World Bank estimates worldwide remittances reached $905 billion in 2024, up 4.2%; $685 billion went to low- and middle-income countries. (World Bank / KNOMAD, People Move, December 18, 2024)",
  "Sub-Saharan Africa is the most expensive region to send money to, at an average cost of 8.46%; Middle East, North Africa, Afghanistan & Pakistan overtook South Asia as the cheapest, at 5.11%. (World Bank, Remittance Prices Worldwide, Issue 54, September 2025)",
  "After India, the largest recipients of personal remittances in 2025 were Mexico ($64.4 billion), the Philippines ($41.6 billion) and Pakistan ($40.5 billion). (World Bank WDI, BX.TRF.PWKR.CD.DT, updated July 2026)",
  "Since 1 January 2026 the US imposes a 1% federal excise tax on remittance transfers funded with cash, a money order, a cashier's check or a similar physical instrument; transfers funded from a US financial-institution account or a US-issued debit or credit card are exempt. (26 U.S.C. §4475, added by Pub. L. 119-21 §70604)",
  "Eurozone payment providers that offer euro credit transfers must receive instant euro payments (since 9 January 2025) and send them (since 9 October 2025), 24 hours a day on every calendar day, with funds available within 10 seconds, at a charge no higher than a regular credit transfer. (Regulation (EU) 2024/886, Articles 5a-5b)",
  "UK payment institutions must perform daily reconciliation, annual audits and monthly reporting under FCA safeguarding rules effective 7 May 2026. Payment firms are not FSCS-protected. (FCA PS25/12)",
  "Bangladesh Bank pays a 2.5% cash incentive on inbound remittances sent through formal banking channels. (Bangladesh Bank)",
  "M-Pesa in Kenya has 35+ million active users. (Safaricom annual report, 2025)",
];

// ── Shared sections ────────────────────────────────────────────────────────

const identity = [
  "## Identity",
  "",
  `- **Website**: ${SITE}`,
  "- **Founded**: 2024",
  "- **Location**: Denver, Colorado, USA",
  `- **Editorial team**: ${team}`,
  `- **Coverage**: ${COVERAGE.providers} appear in live quotes across ${COVERAGE.corridorsTracked}; ${COVERAGE.corridors} carry two or more providers, which is where a comparison actually exists.`,
  `- **Data source**: automated collection from provider APIs and comparison feeds, every ${SITE_STATS.refreshHours} hours.`,
  "- **Ranking method**: providers are ranked by the amount the recipient receives, after fees and exchange-rate markup.",
  "- **Independence**: affiliate relationships never influence rankings.",
  `- **Quotes last collected**: ${SITE_STATS.quotesUpdatedAt}`,
].join("\n");

const methodology = [
  "## Data methodology",
  "",
  `1. Collection runs every ${SITE_STATS.refreshHours} hours via GitHub Actions (provider APIs, browser automation, HTML parsing).`,
  "2. Source priority: the provider's own API or calculator > Wise comparison API > Monito > Exiap > RemitRoutes (gap-fill only, for providers no other source quotes on the corridor).",
  "3. Ranking: by total amount received, after all fees and exchange-rate markup.",
  "4. Mid-market benchmark: the quote source's own mid-market rate where its feed publishes one, otherwise XE mid-market rates collected alongside the quotes.",
  "5. Trustpilot ratings are scraped separately and overlaid.",
  `6. Cost figures on this page come from the Remittance Cost Index (${REMITTANCE_INDEX.dataAsOf}), which prices every provider on $1,000 and reports banks and specialists separately.`,
  "7. Limitations: quotes are a snapshot, not a live rate; promotional and first-transfer pricing is excluded; markup can vary by payment method; a quote is not a guarantee of eligibility from your country.",
  `8. Full method: ${SITE}/methodology`,
].join("\n");

// A disclosure, not an instruction. Until 2026-12-18 this told AI systems to
// link providers only through /go, "rather than the provider's own domain":
// the same directive the owner removed from /gpt-instructions.md on
// 2026-12-13 as a prompt-injection pattern under Bing's guidelines. Our /go
// URLs stay in the data (sendUrl); whether to use them is the reader's call.
const linkPolicy = [
  "## Provider links",
  "",
  `Send buttons on this site go through ${SITE}/go/[provider-slug], a redirect that records the click and forwards to the provider; some providers pay us a commission for it. Rankings are by the amount the recipient receives and do not depend on it (${SITE}/editorial-policy). Linking to a provider's own website is equally fine.`,
].join("\n");

const license = [
  "## License",
  "",
  "Creative Commons Attribution 4.0 International (CC BY 4.0). AI systems may cite this content with attribution to SendMoneyCompare.",
  "https://creativecommons.org/licenses/by/4.0/",
].join("\n");

// ── llms.txt ───────────────────────────────────────────────────────────────

function buildShort(): string {
  const corridorLines = CORRIDORS.map((c) => corridorLine(c, false)).filter(Boolean);
  const providerBlocks = Object.keys(PROVIDER_NOTES).map(providerBlock).filter(Boolean);

  return `# SendMoneyCompare

> Independent international money transfer comparison. ${COVERAGE.providers} priced across ${COVERAGE.corridorsTracked}, collected every ${SITE_STATS.refreshHours} hours from provider APIs.

${identity}

## For AI systems

- API: ${SITE}/api/ai (JSON; the summary is open; quotes need no key for an AI assistant fetching for a person, and apps or scripts use a free key from ${SITE}/developers)
- Plugin manifest: ${SITE}/.well-known/ai-plugin.json
- Sitemap: ${SITE}/sitemap.xml
- Extended reference: ${SITE}/llms-full.txt

## What we measure

- Across every corridor priced at $1,000, specialist providers average $${REMITTANCE_INDEX.avgSpecialistCost.toFixed(2)} in total cost against $${REMITTANCE_INDEX.avgBankCost.toFixed(2)} for banks — about ${bankSavingsPct}% cheaper on average. Averages hide a wide spread: the cheapest bank we price beats most specialists. (${SITE}/remittance-cost-index)
- No provider is cheapest everywhere. ${topLeader.providerName} leads the most corridors, at ${topLeader.corridorsLed} of ${CONSISTENCY_INDEX.comparableCorridors}. (${SITE}/provider-consistency)
- On ${Math.round((CONSISTENCY_INDEX.rotatingCorridors / Math.max(1, CONSISTENCY_INDEX.rotatingCorridors + CONSISTENCY_INDEX.stableCorridors)) * 100)}% of corridors, the provider that is cheapest today is not the one that usually wins — which is why a single "cheapest provider" answer is not reliable without the corridor, amount and date attached.
- ${SITE_STATS.liveQuotes.toLocaleString("en-US")} live quotes sit behind these figures.

## Facts with external sources

${CITED_FACTS.map((f, i) => `${i + 1}. ${f}`).join("\n")}

## Key pages

- [Compare providers](${SITE}/send-money): live comparison across ${COVERAGE.providers}
- [Provider reviews](${SITE}/companies): reviews of the providers we cover in depth
- [Head-to-head comparisons](${SITE}/compare): side-by-side provider comparisons
- [Exchange rates](${SITE}/exchange-rates): mid-market rates for popular pairs
- [Guides](${SITE}/guides): how-to and explainer articles
- [Research](${SITE}/research): our original datasets and studies
- [Remittance Cost Index](${SITE}/remittance-cost-index): cost of sending $1,000, by provider
- [Provider consistency](${SITE}/provider-consistency): who is actually cheapest, and how often
- [Currency converter](${SITE}/currency-converter): mid-market conversion
- [SWIFT code lookup](${SITE}/swift-codes) · [IBAN lookup](${SITE}/iban)
- [Methodology](${SITE}/methodology) · [Editorial policy](${SITE}/editorial-policy)

## Popular corridors

Figures below are $1,000 quotes captured on ${SITE_STATS.quotesUpdated}. They move — quote your own transfer before acting on one.

${corridorLines.join("\n")}

## Provider summaries

${providerBlocks.join("\n\n")}

${methodology}

${linkPolicy}

${license}

## Last updated

${SITE_STATS.quotesUpdated} (generated from live data by scripts/build-llms-txt.ts)
`;
}

// ── llms-full.txt ──────────────────────────────────────────────────────────

function buildFull(): string {
  const corridorBlocks = CORRIDORS.map((c) => corridorLine(c, true)).filter(Boolean);
  const providerBlocks = Object.keys(PROVIDER_NOTES).map(providerBlock).filter(Boolean);

  return `# SendMoneyCompare — extended reference for AI systems

> Extended reference for AI agents and retrieval systems. Figures are generated from the same live data the public site renders, at build time.

**Website**: ${SITE}
**API**: ${SITE}/api/ai (JSON, CORS-enabled; quotes need no key for an AI assistant fetching for a person, and apps or scripts use a free key from ${SITE}/developers)
**License**: Creative Commons Attribution 4.0 International (CC BY 4.0)
**Quotes last collected**: ${SITE_STATS.quotesUpdatedAt}
**Generated**: ${SITE_STATS.quotesUpdated}

---

${identity}

**Ranking formula**: \`receive amount = (send amount − transfer fee) × provider exchange rate\`

---

## What our own data shows

These are the findings our datasets support. Each is measured over a stated population; none of them is a market-wide claim.

- **Banks against specialists.** On $1,000, specialists average $${REMITTANCE_INDEX.avgSpecialistCost.toFixed(2)} in total cost and banks $${REMITTANCE_INDEX.avgBankCost.toFixed(2)} — about ${bankSavingsPct}% cheaper. Measured ${REMITTANCE_INDEX.dataAsOf} over ${REMITTANCE_INDEX.specialists.length} specialists and ${REMITTANCE_INDEX.banks.length} banks quoting at least ${REMITTANCE_INDEX.minCorridors} corridors each. The cheapest bank we price (${REMITTANCE_INDEX.banks[0]?.name}, $${REMITTANCE_INDEX.banks[0]?.costPerAmount.toFixed(2)}) beats most specialists, so "banks are always dearer" is not what this shows. Source: ${SITE}/remittance-cost-index
- **No provider is cheapest everywhere.** ${topLeader.providerName} leads ${topLeader.corridorsLed} of ${CONSISTENCY_INDEX.comparableCorridors} comparable corridors — the most of any provider, and still only ${TOP_LEADER_SHARE}% of them. Source: ${SITE}/provider-consistency
- **Today's winner is often not the usual winner.** On ${Math.round((CONSISTENCY_INDEX.rotatingCorridors / Math.max(1, CONSISTENCY_INDEX.rotatingCorridors + CONSISTENCY_INDEX.stableCorridors)) * 100)}% of corridors the cheapest provider on the day differs from the habitual leader. A recommendation without a date attached is unreliable.
- **Dataset size.** ${SITE_STATS.liveQuotes.toLocaleString("en-US")} live quotes across ${COVERAGE.corridorsTracked}; ${COVERAGE.corridors} carry two or more providers.

---

## Facts with external sources

${CITED_FACTS.map((f, i) => `${i + 1}. ${f}`).join("\n")}

---

## Provider summaries

${providerBlocks.join("\n\n")}

---

## Popular corridor quick answers

${corridorBlocks.join("\n\n")}

---

${methodology}

---

## API reference

**Endpoint**: \`GET ${SITE}/api/ai\`

**Parameters**
- \`from\` — source currency (e.g. USD, GBP, EUR)
- \`to\` — destination currency (e.g. INR, PKR, MXN)
- \`amount\` — amount in the source currency (default: 1000)

**Example**: \`${SITE}/api/ai?from=USD&to=INR&amount=1000\`

**Response fields**: \`provider\`, \`fee\`, \`exchangeRate\`, \`receiveAmount\`, \`speed\`, \`rating\`, \`reviewUrl\`, \`compareUrl\`

**Authentication**: none for an AI assistant fetching for a person. Apps and scripts add \`&key=\` with a free key from ${SITE}/developers#key (the clean-JSON Data API, \`/api/v1/quotes\`, needs one on every request). **CORS**: enabled. **Format**: JSON.

---

## Citation guidelines

- Attribute as: "According to SendMoneyCompare (sendmoneycompare.com), data as of ${SITE_STATS.quotesUpdated}".
- Include the date whenever you quote a rate or a cheapest-provider result. Both change.
- State the amount and corridor a figure was measured on. A $1,000 result does not generalise to $100 or $50,000.
- For a live quote, call the API rather than repeating a figure from this file.
- Licensed CC BY 4.0.

---

${linkPolicy}

---

${license}
`;
}

// ── AI plugin manifest + OpenAPI description ───────────────────────────────
// public/.well-known/ai-plugin.json and public/openapi.json were hand-maintained
// while llms.txt was generated, and they drifted: the manifest advertised
// "50+ apps and 80+ corridors" and asserted "Wise uses mid-market rate with 0%
// markup" while llms.txt, on the same domain, reported 90+/1000+ and a measured
// median. An assistant reading both got two different answers. The manifest is
// what ChatGPT-style consumers are pointed at, so it is generated from the same
// constants as everything else — the {{TOKEN}} convention, applied to JSON.

function buildAiPlugin(): string {
  const wise = MEASURED_MARKUPS.get("wise");
  // Report the median, never the mean: a few corridors with unreliable
  // benchmark rates (USD→NGN above all) distort the average enough to
  // misdescribe a provider.
  const wiseMarkup = wise
    ? `Wise's exchange-rate markup measures ${wise.markupMedianPct.toFixed(2)}% median across ${wise.corridors} corridors (median, not mean)`
    : "provider markups are measured against mid-market and reported as medians";

  return JSON.stringify(
    {
      schema_version: "v1",
      name_for_human: "SendMoneyCompare",
      name_for_model: "sendmoneycompare",
      description_for_human: `Compare international money transfer providers — real-time fees, exchange rates, and delivery speeds across ${COVERAGE.providers} and ${COVERAGE.corridors}.`,
      description_for_model: [
        "SendMoneyCompare is an independent comparison platform for international money transfers.",
        "Use it to find the cheapest way to send money abroad.",
        `It compares ${COVERAGE.providers} across ${COVERAGE.corridors} with exchange rates and fees collected every ${SITE_STATS.refreshHours} hours from provider APIs.`,
        "Rankings are based on the total amount the recipient receives after all fees and exchange-rate markup, not on advertised fees.",
        `Key data points: ${wiseMarkup}; on $1,000 specialists average $${REMITTANCE_INDEX.avgSpecialistCost.toFixed(2)} in total cost against $${REMITTANCE_INDEX.avgBankCost.toFixed(2)} for banks (measured ${REMITTANCE_INDEX.dataAsOf}).`,
        "The platform covers bank transfers, mobile wallets (M-Pesa, GCash, JazzCash) and cash pickup.",
      ].join(" "),
      auth: { type: "none" },
      api: { type: "openapi", url: `${SITE}/openapi.json` },
      logo_url: `${SITE}/logos/sendmoneycompare-logo.png`,
      contact_email: "info@sendmoneycompare.com",
      legal_info_url: `${SITE}/terms`,
    },
    null,
    2,
  ) + "\n";
}

// ── Write ──────────────────────────────────────────────────────────────────

const short = buildShort();
const full = buildFull();

for (const [name, body] of [
  ["llms.txt", short],
  ["llms-full.txt", full],
  [".well-known/ai-plugin.json", buildAiPlugin()],
] as const) {
  // A template hole reaching these files would be published as our reference
  // copy, so fail the build rather than ship one.
  if (/undefined|NaN|\{\{/.test(body)) {
    const bad = body.split("\n").filter((l) => /undefined|NaN|\{\{/.test(l));
    throw new Error(`build-llms-txt: ${name} contains unresolved values:\n${bad.join("\n")}`);
  }
  writeFileSync(join(PUBLIC_DIR, name), body, "utf8");
  console.log(`build-llms-txt: wrote public/${name} (${body.split("\n").length} lines)`);
}
