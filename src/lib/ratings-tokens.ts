// App-store ratings, overlaid from the scraper output so guide copy never
// hardcodes a score. Guide content carries tokens (see renderDataTokens) that
// are replaced at render time with whatever the latest scrape holds.
//
// Read this before using these numbers in copy: app-store scores are NOT
// comparable to Trustpilot. Stores prompt happy users inside the app at a
// good moment, so nearly every provider lands between 4.6 and 4.9 and the
// metric barely discriminates. PayPal is the clearest case — 1.3 on
// Trustpilot, 4.8 on the App Store. Always present the two side by side,
// never swap one in for the other.
import appRatingsData from "@/data/scraped/app-store-ratings.json";
import trustpilotData from "@/data/scraped/trustpilot-ratings.json";
import { SITE_STATS, atLeast } from "./site-stats";
import { resolveRouteProviderTokens } from "./provider-counts";
import { generateQuotes } from "@/lib/quotes-engine";
import { getMidMarketRate, quoteDataDate, providerNames } from "@/lib/unified-quotes";
import everSeenProviderNames from "@/data/provider-names.json";
import payoutGaps from "@/data/payout-gaps.json";
import { providers, HIDDEN_PROVIDER_SLUGS, type TransferQuote } from "@/data/providers";
import { sendCurrencies, currencies } from "@/data/transfer-currencies";
import { companyPageRenders } from "@/lib/route-map";
import { getGoUrl } from "@/lib/affiliate";
import { MEASURED_MARKUPS, REMITTANCE_INDEX } from "@/lib/remittance-cost-index";
import { CONSISTENCY_ROWS, CONSISTENCY_INDEX, TOP_LEADER, ROTATION_RATE } from "@/lib/consistency-index";
import { ibanStructures } from "@/data/iban";
import { ibanPageRenders } from "@/lib/route-map";
import { compareHashHref, gateBodyLinks, isLinkEligible } from "@/lib/link-eligibility";
import { routeIneligibleCorridorLinks } from "@/lib/body-corridor-links";
import { RECEIVING_BANK_DETAILS } from "@/data/receiving-bank-details";
import { computeBusinessFxIndex, BUSINESS_FX_SLUGS, type BusinessFxIndex } from "@/lib/business-fx-index";
import corridorLeaders from "@/data/scraped/corridor-leaders.json";
import { AMOUNT_TIER_INDEX } from "@/lib/amount-tier-index";
import CORRIDOR_LEADERS from "@/data/scraped/corridor-leaders.json";
import { getRateInsight } from "@/lib/rate-history";
import { getBankAggregateStats, getBankCorridorQuotes } from "@/lib/bank-comparisons";
import { renderSpeedTokens } from "@/lib/delivery-speed";
import { unrankedLabel } from "@/lib/unranked-quotes";
import { activeSponsorship } from "@/data/sponsorships";
import { cashPickupFor, type CashPrice } from "@/lib/cash-pickup";

export interface StoreRating {
  score: number | null;
  ratingCount: number | null;
  appName: string | null;
}

export interface AppRating {
  slug: string;
  name: string;
  storefront: string;
  apple: StoreRating & { appleId: string };
  googlePlay: StoreRating & { playPackage: string };
  dateCollected: string;
}

const appRatings = appRatingsData as AppRating[];

const byslug = new Map(appRatings.map((r) => [r.slug, r]));

const trustpilotBySlug = new Map(
  (trustpilotData as { slug: string; score: number | null; totalReviews: number | null }[]).map(
    (r) => [r.slug, r]
  )
);

export function getAppRating(slug: string): AppRating | undefined {
  return byslug.get(slug);
}

function fmtCount(n: number | null): string {
  if (n === null) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return n.toLocaleString("en-US");
}

function fmtStore(r: StoreRating | undefined): string {
  if (!r || r.score === null) return "—";
  return `${r.score.toFixed(1)} (${fmtCount(r.ratingCount)})`;
}

/**
 * Inline app-store scores for one provider, e.g. "4.9 App Store / 4.8 Google Play".
 * Returns an empty string when we have no data, so copy degrades cleanly.
 */
export function renderAppScores(slug: string): string {
  const r = byslug.get(slug);
  if (!r) return "";
  const parts: string[] = [];
  if (r.apple.score !== null) parts.push(`${r.apple.score.toFixed(1)} App Store`);
  if (r.googlePlay.score !== null) parts.push(`${r.googlePlay.score.toFixed(1)} Google Play`);
  return parts.join(" / ");
}

/**
 * Inline Trustpilot score for one provider, e.g. "4.3/5 (299K reviews)".
 * These were previously hardcoded in guide copy and drifted months out of
 * date; the token keeps them tied to the scrape.
 */
export function renderTrustpilot(slug: string): string {
  const tp = trustpilotBySlug.get(slug);
  if (!tp || tp.score === null) return "";
  return `${tp.score.toFixed(1)}/5 (${fmtCount(tp.totalReviews)} reviews)`;
}

/**
 * The full cross-provider table: Trustpilot beside both app stores, ordered
 * by the size of the gap so the comparability problem is the visible story
 * rather than a footnote.
 */
/**
 * Live four-way cost table for the Wise / Remitly / Xoom / XE comparison guide.
 *
 * WHY A TOKEN RATHER THAN TYPED-IN NUMBERS
 * A four-way "which actually costs less" guide is worthless the moment its
 * figures go stale, and a hand-typed table goes stale silently. This renders
 * from the same indices the rest of the site publishes, so the guide cannot
 * claim a cost the cost index disagrees with.
 *
 * WHY THREE DIFFERENT MEASURES SIT SIDE BY SIDE
 * Average cost alone gives a misleading winner here, and the guide's whole
 * point is that the measures disagree: XE has the lowest average cost of the
 * four while leading almost no corridors, because its average is taken over a
 * far smaller corridor set than Wise's. Publishing the coverage column beside
 * the cost is what stops that being a false headline — the same reason
 * remittance-cost-index.ts separates banks from specialists rather than
 * ranking a five-corridor bank against a 300-corridor specialist.
 */
export function renderFourWayCostTable(): string {
  const SLUGS = ["xe", "wise", "xoom", "remitly"] as const;
  const rows = SLUGS.map((slug) => {
    const cost = REMITTANCE_INDEX.providers.find((p) => p.slug === slug);
    const cons = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
    const tier = AMOUNT_TIER_INDEX.rows.find((r) => r.slug === slug);
    return { slug, cost, cons, tier };
  })
    .filter((r) => r.cost)
    .sort((a, b) => a.cost!.avgCostPct - b.cost!.avgCostPct);

  const body = rows
    .map(({ cost, cons, tier }) => {
      const c = cost!;
      const led = cons ? `${cons.corridorsLed} of ${cons.corridorsQuoted}` : "—";
      const win = cons ? `${cons.winRate.toFixed(1)}%` : "—";
      const small = tier ? `${tier.costSmallPct.toFixed(2)}%` : "not enough data";
      return `<tr><td><strong>${c.name}</strong></td><td>${c.avgCostPct.toFixed(2)}%</td><td>${c.avgFeePct.toFixed(
        2,
      )}% / ${c.avgMarkupPct.toFixed(2)}%</td><td>${c.corridors}</td><td>${led}</td><td>${win}</td><td>${small}</td></tr>`;
    })
    .join("\n");

  return `<div class="blog-table-box">
<h3 style="margin-top: 0;">Wise vs Remitly vs Xoom vs XE — measured cost, ${renderQuoteDate()}</h3>
<table>
<thead><tr><th>Provider</th><th>Avg cost, $1,000</th><th>of which fee / markup</th><th>Corridors priced</th><th>Corridors led</th><th>Days won</th><th>Cost at $100</th></tr></thead>
<tbody>
${body}
</tbody>
</table>
<p class="blog-footnote">Cost is the fee plus the exchange-rate markup as a share of the amount sent. <strong>The averages are not taken over the same corridors</strong> — each provider is priced on the routes it actually quotes, so a provider covering 35 corridors and one covering 350 are not directly comparable on the cost column alone; read it alongside "corridors priced". "Corridors led" counts routes where the provider is the most frequent winner over the trailing 90 days, and "days won" is its share of contested days it quoted on. Full method on the <a href="/remittance-cost-index">Remittance Cost Index</a> and the <a href="/provider-consistency">Provider Consistency Index</a>.</p>
</div>`;
}

export function renderAppRatingsTable(): string {
  const rows = appRatings
    .map((r) => {
      const tp = trustpilotBySlug.get(r.slug);
      const storeScores = [r.apple.score, r.googlePlay.score].filter(
        (s): s is number => s !== null
      );
      const storeAvg =
        storeScores.length > 0
          ? storeScores.reduce((a, b) => a + b, 0) / storeScores.length
          : null;
      const gap = tp?.score != null && storeAvg !== null ? storeAvg - tp.score : null;
      return { r, tp, gap };
    })
    .sort((a, b) => (b.gap ?? -Infinity) - (a.gap ?? -Infinity));

  const body = rows
    .map(({ r, tp, gap }) => {
      const tpCell =
        tp?.score != null ? `${tp.score.toFixed(1)} (${fmtCount(tp.totalReviews)})` : "—";
      const gapCell = gap === null ? "—" : `${gap > 0 ? "+" : ""}${gap.toFixed(1)}`;
      return `<tr><td><strong>${r.name}</strong></td><td>${tpCell}</td><td>${fmtStore(
        r.apple
      )}</td><td>${fmtStore(r.googlePlay)}</td><td>${gapCell}</td></tr>`;
    })
    .join("\n");

  const collected = appRatings[0]?.dateCollected?.slice(0, 10) ?? "";

  return `<div class="blog-table-box">
<h3 style="margin-top: 0;">Trustpilot vs App Store Ratings (All Providers)</h3>
<table>
<thead><tr><th>Provider</th><th>Trustpilot</th><th>App Store (iOS)</th><th>Google Play</th><th>Gap</th></tr></thead>
<tbody>
${body}
</tbody>
</table>
<p class="blog-footnote">Review counts in brackets. "Gap" is the average app-store score minus the Trustpilot score. App-store figures are the US storefront, collected ${collected}; a provider's own marketing usually quotes a global total, which is a larger number than any single storefront reports.</p>
</div>`;
}

/**
 * Replaces data tokens in guide/article HTML with live scraped values.
 * Unknown tokens are left untouched rather than blanked, so a typo is
 * visible in review instead of silently deleting content.
 */
// ── Live quote tokens ─────────────────────────────────────────────────────
// Guides used to carry rate figures in prose ("recipient gets ₹91,596") that
// were true the week they were written and false every week after, while the
// product surface next to them showed the live number — /guides/wise-vs-remitly
// and /compare/wise-vs-remitly disagreed by ₹2,000 on the same $1,000 USD→INR
// transfer. These tokens read the same generateQuotes() the comparison tables
// use, so an article can quote a figure without owning it.
//
//   {{RECEIVE:wise:USD:INR:1000}}          ₹93,867
//   {{CASH_PICKUP:western-union:USD:INR:1000}}  "₹91,341 (a $5.99 fee) paid from a
//        bank account, or ₹90,510 (a $5.99 fee) by debit card": collected in cash,
//        from the provider's own catalog (src/lib/cash-pickup.ts); never ranked
//   {{FEE:wise:USD:INR:1000}}              $6.85
//   {{MARKUP:wise:USD:INR:1000}}           0%  |  0.32%  |  below mid-market
//   {{COST:wise:USD:INR:1000}}             $6.85   (fee + markup, send currency)
//   {{CHEAPER:wise:remitly:USD:INR:1000}}  Remitly   (the one that delivers more)
//   {{PRICIER:wise:remitly:USD:INR:1000}}  Wise
//   {{RECEIVE_DIFF:wise:remitly:USD:INR:1000}}  ₹345  (absolute gap)
//   {{QUOTE_LIST:USD:INR:1000:xoom,instarem,remitly,wise}}  <li>…</li> per
//        provider with a quote, best payout first, linked where a review exists
//   {{QUOTE_TABLE:USD:INR:1000}}           a full <tr> league table for the
//        corridor — every provider quoting it, most received first
//   {{MARKUP_BY_CORRIDOR}}                 fee + markup per major corridor —
//        cheapest provider, its fee and markup, the median across everyone
//        quoting the route, and the worst. Takes an optional amount
//        ({{MARKUP_BY_CORRIDOR:5000}}); defaults to 1000 of the send currency.
//   {{BEST_PROVIDER:USD:INR:1000}}         TapTap Send
//   {{BEST_RECEIVE:USD:INR:1000}}          ₹94,411
//   {{WORST_PROVIDER|WORST_RECEIVE:…}}     the other end of the same table
//   {{SPREAD:USD:INR:1000}}                ₹6,797  (best minus worst)
//   {{SPREAD_PCT:USD:INR:1000}}            4.6%    (how much more the best delivers)
//   {{PAYOUT_GAP:USD:INR}}                 8.5%    the same gap on the median day
//        of the quote history, at the 100-unit send it keeps — say "$100";
//        {{PAYOUT_GAP_DAYS:…}} 266, {{PAYOUT_GAP_PERIOD:…}} "13 March – 12
//        December 2026" (build-payout-gaps.ts, prebuild)
//   {{MID_RATE:USD:INR}}                   94.5145 (mid-market, from the XE snapshot)
//   {{MID_RECEIVE:USD:INR:1000}}           ₹94,515 (the amount at mid-market, i.e.
//        what a transfer would deliver with no markup and no fee)
//   {{QUOTE_DATE}}                         6 September 2026
//   {{COST_PCT:wise:USD:INR:1000}}         0.69%  (total cost as % of amount sent)
//   {{AVG_MARKUP:instarem}}                "0.70% median across the 166 corridors we
//        quote it on" — the honest version of a hand-typed "average markup of
//        0.42%". Renders its own denominator on purpose: this mean is taken
//        over every amount, while the /remittance-cost-index table is $1,000
//        only, so the two figures differ slightly and each must say which it is.
//   {{RATINGS_DATE}}                       6 September 2026 (Trustpilot scrape)
//   {{IBAN_FORMAT_TABLE}}                  89-country IBAN length/example table
//   {{IBAN_LENGTH_RANGE}}                  "from 15 characters (Norway) to 33 (Russia)"
//   {{IBAN_COUNTRY_COUNT}}                 89 (countries in the IBAN format list)
//   {{BANK_DETAILS_TABLE}}                 what a recipient in 14 countries gives a sender,
//        IBAN length from the same list, a comparison link per row
//   {{LEADS:wise}}                         44 of the 212 corridors we can compare
//   {{LEADER_MAP}}                         a table of who actually leads, by
//        provider, with the corridor count and examples — the answer to "which
//        app is best" is "it depends on your route", stated with the evidence
//   {{UNANIMOUS_LEAD:taptap-send}}          "10 corridors — including EUR → CNY,
//        GBP → CNY and USD → MYR — where it delivered the most on every one of
//        the last 91 days we could compare". The strongest honest claim a
//        provider can make here, and it goes unstated because nothing computed it.
//   {{CORRIDOR_LEADER_SHORT:USD:INR}}      "Ria Money Transfer (73 of 91 days)" — table cells
//   {{LEAD_RECORD:taptap-send:USD:INR}}   "the most frequent leader on this route in our
//        quotes (66 of the last 91 days)", or who leads instead — after "{Provider} is"
//   {{CORRIDOR_LEADER:USD:INR}}            "Ria Money Transfer, which led on 73 of
//        the last 91 days we could compare" — the measured leader
//        for ONE corridor, as opposed to {{LEADS:}}'s site-wide count
//   {{BANK_SAVINGS_PCT}}                   46%   (specialist vs bank on $1,000)
//   {{BUSINESS_SAVINGS_PCT}}               62%   (business-FX specialist vs bank, $5,000)
//   {{BUSINESS_BANK_COST_PCT}}             4.32% (avg bank all-in cost, $5,000)
//   {{BUSINESS_SPECIALIST_COST_PCT}}       1.65% (avg business-FX specialist, $5,000)
//   {{AVG_BANK_COST}}                      $55.16  (avg bank cost per $1,000)
//   {{AVG_SPECIALIST_COST}}                $29.68  (avg specialist cost per $1,000)
//
// A token we cannot resolve is left in place on purpose: check-assets renders
// every guide at build time and fails on a literal "{{", so a corridor that
// loses coverage fails the build instead of shipping a hole in a sentence.

/**
 * Average cost saved by using a specialist rather than a bank on $1,000, as a
 * whole percent. Mirrors the same calculation the /remittance-cost-index page
 * puts in its "Savings vs banks" tile, so the guide and the study cannot
 * disagree.
 */
/**
 * Business-FX index, computed at most once per build.
 *
 * Business guides quoted the same "80-95% cheaper than banks" range as the
 * consumer ones, though it is a different population at a different amount.
 * Measured at $5,000 the gap is 4.32% against 1.65% — about 62% — so the two
 * families of claim now read from their own study and say which one it is.
 */
let businessIdx: BusinessFxIndex | undefined;
function businessFx(): BusinessFxIndex {
  if (!businessIdx) businessIdx = computeBusinessFxIndex();
  return businessIdx;
}

function businessSavingsPct(): number {
  const { bankAvgCostPct: bank, specialistAvgCostPct: spec } = businessFx();
  return bank > 0 ? Math.round(((bank - spec) / bank) * 100) : 0;
}

function bankSavingsPct(): number {
  const { avgBankCost: bank, avgSpecialistCost: spec } = REMITTANCE_INDEX;
  return bank > 0 ? Math.round(((bank - spec) / bank) * 100) : 0;
}

const quoteCache = new Map<string, TransferQuote[]>();
function quotesFor(from: string, to: string, amount: number): TransferQuote[] {
  const key = `${from}_${to}_${amount}`;
  let q = quoteCache.get(key);
  if (!q) {
    q = generateQuotes(amount, from, to).filter((x) => !x.isIndicative);
    quoteCache.set(key, q);
  }
  return q;
}
function quoteFor(slug: string, from: string, to: string, amount: number): TransferQuote | undefined {
  return quotesFor(from, to, amount).find((q) => q.providerSlug === slug);
}

const allQuoteCache = new Map<string, TransferQuote[]>();
/**
 * The provider's unranked row (above-market, implausible or stale — shown
 * labelled, never ranked) when it has no ranked one. Only single-provider tokens
 * read it, and they print the label with the figure; comparisons and best/worst
 * tokens never see it.
 */
function unrankedQuoteFor(slug: string, from: string, to: string, amount: number): TransferQuote | undefined {
  const key = `${from}_${to}_${amount}`;
  let all = allQuoteCache.get(key);
  if (!all) allQuoteCache.set(key, (all = generateQuotes(amount, from, to)));
  return all.find((q) => q.providerSlug === slug && q.unranked);
}

function symbolFor(code: string): string {
  return (
    sendCurrencies.find((c) => c.code === code)?.symbol ??
    currencies.find((c) => c.code === code)?.symbol ??
    ""
  );
}
function fmtMoney(code: string, n: number, digits = Math.abs(n) >= 10_000 ? 0 : 2): string {
  const num = n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sym = symbolFor(code);
  return sym ? `${sym}${num}` : `${num} ${code}`;
}
function markupPctOf(q: TransferQuote, from: string, to: string): number {
  const mid = getMidMarketRate(from, to);
  return mid > 0 ? (1 - q.exchangeRate / mid) * 100 : 0;
}
function fmtMarkup(pct: number): string {
  if (pct < -0.05) return "below mid-market";
  if (pct < 0.05) return "0%";
  return `${pct.toFixed(2)}%`;
}
/** Fee plus the cost of the rate markup, in the send currency. */
function totalCost(q: TransferQuote, from: string, to: string, amount: number): number {
  return q.fee + (Math.max(0, markupPctOf(q, from, to)) / 100) * amount;
}

/**
 * Every provider any scrape has ever quoted (provider-names.json only grows:
 * build-provider-names.ts merges), plus the curated list. "Known" must not
 * mean "quoted today": `providerNames` holds only slugs in the current data,
 * so when every feed dropped BMO on 2026-12-12, {{MARKUP:bmo:CAD:USD:1000}}
 * read as a typo, stayed literal, and check:assets failed three production
 * builds in a row. A provider we have quoted before is a data gap, not a typo.
 */
const EVER_SEEN = everSeenProviderNames as Record<string, string>;
function knownProvider(slug: string): boolean {
  return slug in providerNames || slug in EVER_SEEN || providers.some((p) => p.slug === slug);
}

function providerName(slug: string): string {
  return providers.find((p) => p.slug === slug)?.name ?? providerNames[slug] ?? EVER_SEEN[slug] ?? slug;
}
/**
 * Affiliate href for a table row, tagged with the corridor and amount so the
 * /go route can attribute the click. `src` marks it as a guide-table click,
 * which is what distinguishes it from a corridor-page or sticky-bar click in
 * the provider report.
 */
function goHref(slug: string, from: string, to: string, amount: number): string {
  return getGoUrl(slug, {
    sourceCurrency: from,
    targetCurrency: to,
    sourceAmount: amount,
    clickref: "guide_table",
  });
}

function providerLink(slug: string): string {
  const name = providerName(slug);
  return companyPageRenders(slug) ? `<a href="/companies/${slug}">${name}</a>` : name;
}

/**
 * Providers quoting a corridor, ordered strictly by what the recipient gets.
 *
 * NOT rankQuotes() order. That applies a 0.1% materiality band and breaks ties
 * by rating, which is right for the product tables but prints a visibly
 * smaller payout above a larger one — unreadable in an article table whose
 * entire claim is "who gives your recipient the most money", and whose next
 * sentence quotes the gap between the top and bottom row.
 */
function byPayout(from: string, to: string, amount: number): TransferQuote[] {
  return [...quotesFor(from, to, amount)].sort((a, b) => b.receiveAmount - a.receiveAmount);
}

function fmtRate(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

/** The day of the freshest quote, e.g. "6 September 2026". */
function longDate(iso: string): string {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * IBAN format reference: every country we hold a structure for, with its length
 * and a validated example.
 *
 * Built because /guides/iban-numbers-explained earns 809 Bing impressions and
 * ZERO clicks at position 7.2 (May 2026 export). Its queries are lookups —
 * "iban lu", "iban ie", "german iban example", "iban format by country" — and
 * the page answered none of them: it explained what an IBAN is while the reader
 * wanted Luxembourg's length. The /iban/[country] pages that DO answer those
 * convert well (Italy: 723 impressions, 22 clicks, position 4.3), so the table
 * both satisfies the query in place and routes to them.
 *
 * Country names are linked only where ibanPageRenders() confirms a page — 24 of
 * the 89 structures have no /iban page, and interpolating their slugs into
 * hrefs is the exact mistake that produced 5,526 links into 404s in the
 * 2026-09-02 audit.
 */
export function renderIbanFormatTable(): string {
  const rows = (ibanStructures as {
    country: string; code: string; length: number; ibanExample: string; sepa: boolean;
  }[])
    .slice()
    .sort((a, b) => a.country.localeCompare(b.country))
    .map((c) => {
      const slug = c.country.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const name = ibanPageRenders(slug)
        ? `<a href="/iban/${slug}">${c.country}</a>`
        : c.country;
      return `<tr><td>${name}</td><td><code>${c.code}</code></td><td>${c.length}</td><td><code>${c.ibanExample}</code></td><td>${c.sepa ? "Yes" : "No"}</td></tr>`;
    })
    .join("");
  return `<div class="overflow-x-auto"><table><thead><tr><th>Country</th><th>Code</th><th>Length</th><th>Example IBAN</th><th>SEPA</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

type IbanRow = { country: string; code: string; length: number };
const IBAN_ROWS = ibanStructures as IbanRow[];

/**
 * Shortest and longest IBAN in the format list. The IBAN guide said "from 15
 * characters (Norway) to 34 characters (Jordan)": 34 is the standard's
 * ceiling, and a Jordanian IBAN is 30.
 */
export function renderIbanLengthRange(): string {
  const sorted = IBAN_ROWS.slice().sort((a, b) => a.length - b.length);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  return `from ${min.length} characters (${min.country}) to ${max.length} (${max.country})`;
}

export function renderBankDetailsTable(): string {
  const lengthOf = new Map(IBAN_ROWS.map((r) => [r.code, r.length]));
  const rows = RECEIVING_BANK_DETAILS.map((r) => {
    const len = r.ibanCode ? lengthOf.get(r.ibanCode) : undefined;
    const iban = len ? `Yes, ${len} characters` : "No";
    const compare = `<a href="${compareHashHref(r.from, r.currency, 1000)}">${r.from} → ${r.currency}</a>`;
    return `<tr><td>${r.country}</td><td>${iban}</td><td>${r.local}</td><td>${compare}</td></tr>`;
  }).join("");
  return `<div class="overflow-x-auto"><table><thead><tr><th>Sending to</th><th>IBAN?</th><th>What the recipient gives you</th><th>Compare</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderQuoteDate(): string {
  return longDate(quoteDataDate ?? new Date().toISOString().slice(0, 10));
}

/**
 * The day the Trustpilot scores on the site were collected.
 *
 * Guide copy said scores were "verified as of March 2026" while
 * {{TRUSTPILOT:…}} rendered whatever the latest scrape held — the number was
 * current and the sentence next to it was six months old.
 */
export function renderRatingsDate(): string {
  const dates = (trustpilotData as { dateCollected?: string }[])
    .map((r) => r.dateCollected)
    .filter((d): d is string => typeof d === "string")
    .sort();
  const latest = dates[dates.length - 1];
  return latest ? longDate(latest) : renderQuoteDate();
}

/**
 * A provider-quote token whose provider has no valid quote today.
 *
 * WHY
 * {{RECEIVE:taptap-send:CAD:INR:1000}} reads one provider's live row. On
 * 2026-10-12 TapTap's CAD→INR came back at a round 68, better than
 * mid-market, so the quote integrity gate quarantined it; the token had
 * nothing to read, stayed literal, and check:assets failed four production
 * builds in a row on a data commit. (Such rows are now shown, labelled —
 * unrankedQuoteFor — so this covers a provider with no row at all.) A data gap is not an authoring error:
 * the claim around the figure is dropped for that build (the sentence, or
 * the list item it sits in), and it returns with the next valid quote.
 * A token naming an unknown provider or currency is still a typo, and is
 * still left literal for check:assets to fail.
 */
const UNPRICED = "\u0000UNPRICED\u0000";
const unpricedLogged = new Set<string>();

function unpriced(match: string, slugs: string[], from: string, to: string): string {
  const known =
    slugs.every(knownProvider) &&
    [from, to].every((c) => currencies.some((x) => x.code === c) || sendCurrencies.some((x) => x.code === c));
  if (!known) return match;
  if (!unpricedLogged.has(match)) {
    unpricedLogged.add(match);
    console.warn(`[ratings-tokens] no valid quote for ${match}; the claim around it is dropped this build`);
  }
  return UNPRICED;
}

/**
 * {{CASH_PICKUP:western-union:USD:INR:1000}}: what the recipient collects in
 * cash for the same total outlay, paid from a bank account and by debit card
 * (they can differ a lot: US→GBP $1,000 on 2026-12-18 was 0.7659 vs 0.7084).
 * Only at an amount the catalog priced; a gap drops the claim like {{RECEIVE}}.
 */
function renderCashPickupToken(match: string, slug: string, from: string, to: string, amount: number): string {
  const cp = cashPickupFor(slug, from, to, amount);
  if (!cp) return unpriced(match, [slug], from, to);
  const part = (p: CashPrice) => `${fmtMoney(to, p.receiveAmount)} (${p.fee === 0 ? "no fee" : `a ${fmtMoney(from, p.fee, 2)} fee`})`;
  const { bank, card } = cp;
  if (bank && card && bank.fee === card.fee && Math.abs(bank.receiveAmount - card.receiveAmount) <= bank.receiveAmount * 0.0005) {
    return `${part(bank)} paid from a bank account or by debit card`;
  }
  return [bank && `${part(bank)} paid from a bank account`, card && `${part(card)} by debit card`].filter(Boolean).join(", or ");
}

/**
 * The same rule for a provider-level measurement: {{AVG_MARKUP:revolut}},
 * {{AVGCOST:…}}, the amount tiers and the lead counts read quotes and their
 * history, so a provider one source stops quoting has none. On 2026-10-20
 * Monito's daily scrape came back without Revolut on any route (its only
 * source, 75 quotes the day before), and the Revolut card-fees guide's
 * measured-markup sentence failed four production builds in a row, data
 * commits and code alike. A known provider we cannot measure this build drops
 * the claim; an unknown slug is still a typo and still fails check:assets.
 */
function unmeasured(match: string, slug: string): string {
  if (!knownProvider(slug)) return match;
  if (!unpricedLogged.has(match)) {
    unpricedLogged.add(match);
    console.warn(`[ratings-tokens] no measurement for ${match}; the claim around it is dropped this build`);
  }
  return UNPRICED;
}

/**
 * The same rule for a route-level ranking: {{BEST_PROVIDER}}, {{SPREAD}},
 * {{PROVIDER_TALLY}} and the rest need 3+ ranked quotes, because naming a
 * "best" out of two is the superlative rule 6 forbids. That depth moves with
 * every scrape. On 2026-11-14 AED→PKR fell to 2 ranked quotes and the UAE→
 * Pakistan guide's Quick Answer failed four builds in a row (three production
 * data commits and a guide PR) until the guide was reworded by hand. A route of
 * known currencies that is too thin this build drops the claim; an unknown
 * currency code is still a typo and still fails check:assets.
 */
function knownPair(from: string, to: string): boolean {
  return [from, to].every((c) => currencies.some((x) => x.code === c) || sendCurrencies.some((x) => x.code === c));
}
function thinRoute(match: string, from: string, to: string, ranked: number): string {
  if (!knownPair(from, to)) return match;
  if (!unpricedLogged.has(match)) {
    unpricedLogged.add(match);
    console.warn(
      `[ratings-tokens] ${from}→${to} has ${ranked} ranked quote(s), fewer than 3, for ${match}; the claim around it is dropped this build`,
    );
  }
  return UNPRICED;
}

/** A route of known currencies with too little history for {{PAYOUT_GAP…}}: drop the claim. */
const PAYOUT_GAPS = (payoutGaps as { pairs: Record<string, { gapPct: number; days: number; from: string; to: string }> }).pairs;
function unmeasuredRoute(match: string, from: string, to: string): string {
  if (!knownPair(from, to)) return match;
  if (!unpricedLogged.has(match)) {
    unpricedLogged.add(match);
    console.warn(`[ratings-tokens] ${from}→${to} has under 30 compared days of history for ${match}; the claim around it is dropped this build`);
  }
  return UNPRICED;
}

// Sources, not instances: a shared /g regex carries lastIndex between calls.
const BLOCK_OPEN = String.raw`<(?:p|li|td|th|div|h[1-6]|blockquote)(?:\s[^>]*)?>|<br\s*\/?>`;
const SENTENCE_END = String.raw`[.!?](?=\s|<|$)`;

/**
 * Removes the claim around each UNPRICED marker: its list item; in a table
 * cell, the cell reads "—"; otherwise its sentence.
 */
function dropUnpricedClaims(html: string): string {
  let out = html;
  for (let i = out.indexOf(UNPRICED); i !== -1; i = out.indexOf(UNPRICED)) {
    const liOpen = Math.max(out.lastIndexOf("<li>", i), out.lastIndexOf("<li ", i));
    const liEnd = out.indexOf("</li>", i);
    if (liOpen > out.lastIndexOf("</li>", i) && liEnd !== -1) {
      out = out.slice(0, liOpen) + out.slice(liEnd + "</li>".length);
      continue;
    }
    let start = 0;
    let block = "";
    for (const m of out.slice(0, i).matchAll(new RegExp(BLOCK_OPEN, "gi"))) {
      if (m.index! + m[0].length >= start) [start, block] = [m.index! + m[0].length, m[0]];
    }
    const tail = out.slice(i);
    const close = tail.search(/<\/(?:p|li|td|th|div|h[1-6]|blockquote)>/i);
    if (/^<t[dh]/i.test(block) && close !== -1) {
      out = out.slice(0, start) + "—" + out.slice(i + close);
      continue;
    }
    for (const m of out.slice(0, i).matchAll(new RegExp(SENTENCE_END, "g"))) start = Math.max(start, m.index! + 1);
    const stop = new RegExp(SENTENCE_END).exec(tail);
    const endRel = stop && (close === -1 || stop.index < close) ? stop.index + 1 : close === -1 ? tail.length : close;
    const head = out.slice(0, start);
    const rest = out.slice(i + endRel).replace(/^\s+/, head.endsWith(">") ? "" : " ");
    out = (head + rest).replace(/<p>\s*<\/p>/g, "");
  }
  return out;
}

function renderQuoteTokens(html: string): string {
  let out = html;

  out = out.replace(
    /\{\{(RECEIVE|FEE|MARKUP|COST|COST_PCT):([a-z0-9-]+):([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, kind: string, slug: string, from: string, to: string, amt: string) => {
      const amount = Number(amt);
      const q = quoteFor(slug, from, to, amount) ?? unrankedQuoteFor(slug, from, to, amount);
      if (!q) return unpriced(match, [slug], from, to);
      const note = q.unranked ? unrankedLabel(q, "token") : "";
      switch (kind) {
        case "RECEIVE":
          return fmtMoney(to, q.receiveAmount) + note;
        case "FEE":
          return fmtMoney(from, q.fee);
        case "MARKUP":
          return fmtMarkup(markupPctOf(q, from, to)) + note;
        case "COST":
          return fmtMoney(from, totalCost(q, from, to, amount)) + note;
        case "COST_PCT":
          return `${((totalCost(q, from, to, amount) / amount) * 100).toFixed(2)}%${note}`;
      }
      return match;
    },
  );

  out = out.replace(
    /\{\{(CHEAPER|PRICIER|RECEIVE_DIFF):([a-z0-9-]+):([a-z0-9-]+):([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, kind: string, a: string, b: string, from: string, to: string, amt: string) => {
      const amount = Number(amt);
      const qa = quoteFor(a, from, to, amount);
      const qb = quoteFor(b, from, to, amount);
      if (!qa || !qb) return unpriced(match, [a, b], from, to);
      const aWins = qa.receiveAmount >= qb.receiveAmount;
      switch (kind) {
        case "CHEAPER":
          return providerName(aWins ? a : b);
        case "PRICIER":
          return providerName(aWins ? b : a);
        case "RECEIVE_DIFF": {
          // A gap is read as a headline ("₹345 more"), so drop the paise once it
          // is in the hundreds; the per-provider figures keep their precision.
          const diff = Math.abs(qa.receiveAmount - qb.receiveAmount);
          return fmtMoney(to, diff, diff >= 100 ? 0 : 2);
        }
      }
      return match;
    },
  );

  out = out.replace(
    /\{\{QUOTE_LIST:([A-Z]{3}):([A-Z]{3}):(\d+):([a-z0-9,-]+)\}\}/g,
    (match, from: string, to: string, amt: string, list: string) => {
      const amount = Number(amt);
      const items = list
        .split(",")
        .map((slug) => ({ slug, q: quoteFor(slug, from, to, amount) }))
        .filter((x): x is { slug: string; q: TransferQuote } => Boolean(x.q))
        .sort((x, y) => y.q.receiveAmount - x.q.receiveAmount);
      if (items.length === 0) return match;
      return items
        .map(
          ({ slug, q }) =>
            `<li><strong>${providerLink(slug)}</strong>: ${fmtMoney(from, q.fee)} fee, ${fmtMarkup(
              markupPctOf(q, from, to),
            )} markup — recipient gets ${fmtMoney(to, q.receiveAmount)}</li>`,
        )
        .join("\n");
    },
  );

  out = out.replace(
    /\{\{QUOTE_TABLE:([A-Z]{3}):([A-Z]{3}):(\d+)(?::(\d+))?\}\}/g,
    (match, from: string, to: string, amt: string, limit: string | undefined) => {
      const rows = byPayout(from, to, Number(amt));
      if (rows.length < 3) {
        // A table stands between blocks, so there is no sentence to drop: the
        // marker would take the neighbouring paragraphs with it. Say why there
        // is no table and hand the reader the live comparison for the route.
        if (!knownPair(from, to)) return match;
        thinRoute(match, from, to, rows.length);
        return (
          `<p>Fewer than three providers are quoting ${from} to ${to} at this amount in our latest data, ` +
          `so we don't rank them here. <a href="${compareHashHref(from, to, Number(amt))}">See the current quotes for this route</a>.</p>`
        );
      }
      const shown = limit ? rows.slice(0, Number(limit)) : rows;
      const medal = ["\u{1F947}", "\u{1F948}", "\u{1F949}"];
      const body = shown
        .map((q, i) => {
          const name = providerLink(q.providerSlug);
          const label = i < 3 ? `${medal[i]} <strong>${name}</strong>` : name;
          const got = fmtMoney(to, q.receiveAmount);
          // Every row is actionable. The table used to render the provider name
          // as a link to our own /companies review and nothing else, so a reader
          // comparing twenty providers in a guide had no way to act on any of
          // them — the same defect the corridor table had. The name still links
          // to the review (research intent, and those pages need the internal
          // link); the action sits at the row end.
          const send = `<a href="${goHref(q.providerSlug, from, to, Number(amt))}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="smc-send">Send</a>`;
          return `<tr><td>${label}</td><td>${fmtMoney(from, q.fee)}</td><td>${fmtRate(
            q.exchangeRate,
          )}</td><td>${i === 0 ? `<strong>${got}</strong>` : got}</td><td>${send}</td></tr>`;
        })
        .join("\n");
      // Self-contained: emits its own <table>. It previously returned bare <tr>
      // rows and relied on each caller supplying the wrapper, which three
      // callers did not — the rows rendered as loose text with no table at all.
      return `<div class="overflow-x-auto"><table><thead><tr><th>Provider</th><th>Fee</th><th>Rate</th><th>They receive</th><th><span class="sr-only">Send</span></th></tr></thead><tbody>${body}</tbody></table></div>`;
    },
  );

  // ── {{MARKUP_BY_CORRIDOR}} ───────────────────────────────────────────────
  // A markup figure only means something next to the route it was measured on.
  // /guides/exchange-rate-markup-explained taught the concept well and then
  // showed a single per-provider table, so it answered "who is cheap" and never
  // "cheap where" — while the whole argument of the page is that the markup is
  // route-specific. The 2026-09-20 AI-citation trial put that topic at 0% share
  // with Wise's own per-corridor pricing pages taking it three times over.
  //
  // Every cell is computed, so the table cannot drift from the quotes. Two
  // guards keep it honest rather than merely full:
  //   * a route needs 3+ providers quoting it, or the median is noise;
  //   * a route whose median markup is negative is dropped, not printed. That
  //     means our mid-market benchmark for the pair is unreliable, not that the
  //     market pays you to send money — USD→NGN reads -3.16% for exactly this
  //     reason and would otherwise head the table as the "cheapest" corridor.
  //
  // The cheapest provider's OWN markup is deliberately not a column: it read
  // "below mid-market" on 8 of 10 routes, which is true (a provider can beat
  // our rate snapshot at a given minute) but says nothing and reads as broken.
  // Provider count, median and worst are the informative three — they give the
  // denominator, the typical cost and the penalty for choosing badly.
  const MARKUP_CORRIDORS: [string, string][] = [
    ["USD", "INR"],
    ["USD", "PHP"],
    ["USD", "MXN"],
    ["USD", "PKR"],
    ["GBP", "INR"],
    ["GBP", "PKR"],
    ["EUR", "INR"],
    ["AED", "INR"],
    ["CAD", "INR"],
    ["AUD", "INR"],
  ];
  out = out.replace(/\{\{MARKUP_BY_CORRIDOR(?::(\d+))?\}\}/g, (match, amt: string | undefined) => {
    const amount = Number(amt ?? 1000);
    const rows: string[] = [];
    for (const [from, to] of MARKUP_CORRIDORS) {
      const quotes = byPayout(from, to, amount);
      if (quotes.length < 3) continue;
      const markups = quotes.map((q) => markupPctOf(q, from, to)).sort((a, b) => a - b);
      const mid = markups.length % 2
        ? markups[(markups.length - 1) / 2]
        : (markups[markups.length / 2 - 1] + markups[markups.length / 2]) / 2;
      if (mid <= 0) continue;
      const best = quotes[0];
      const worst = quotes[quotes.length - 1];
      rows.push(
        `<tr><td><strong>${from} &rarr; ${to}</strong></td>` +
          `<td>${quotes.length}</td>` +
          `<td>${fmtMarkup(mid)}</td>` +
          `<td>${fmtMarkup(markupPctOf(worst, from, to))}</td>` +
          `<td>${providerLink(best.providerSlug)}</td>` +
          `<td>${fmtMoney(from, best.fee)}</td></tr>`,
      );
    }
    // Fewer than three usable routes is a data outage, not a story. Leaving the
    // token unresolved fails check:assets, which is the correct loud failure.
    if (rows.length < 3) return match;
    return (
      `<div class="overflow-x-auto"><table><thead><tr>` +
      `<th>Corridor</th><th>Providers compared</th><th>Median markup</th>` +
      `<th>Worst markup</th><th>Cheapest today</th><th>Its fee</th>` +
      `</tr></thead><tbody>${rows.join("\n")}</tbody></table></div>` +
      `<p class="blog-footnote">Measured on ${amount.toLocaleString("en-US")} of the send currency ` +
      `from our own quote data, ${renderQuoteDate()}. Markup is the provider's rate against the ` +
      `mid-market reference rate; the median is taken across every provider quoting that route, ` +
      `so it moves with the field and not with one provider's promotion.</p>`
    );
  });

  out = out.replace(
    /\{\{(BEST_PROVIDER|BEST_RECEIVE|WORST_PROVIDER|WORST_RECEIVE|SPREAD_PCT|SPREAD|PROVIDER_TALLY):([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, kind: string, from: string, to: string, amt: string) => {
      const rows = byPayout(from, to, Number(amt));
      if (rows.length < 3) return thinRoute(match, from, to, rows.length);
      const best = rows[0];
      const worst = rows[rows.length - 1];
      switch (kind) {
        case "BEST_PROVIDER":
          return providerName(best.providerSlug);
        case "BEST_RECEIVE":
          return fmtMoney(to, best.receiveAmount);
        case "WORST_PROVIDER":
          return providerName(worst.providerSlug);
        case "WORST_RECEIVE":
          return fmtMoney(to, worst.receiveAmount);
        case "SPREAD": {
          // A gap is a headline number: whole units once it is in the hundreds,
          // cents below that (a €71.60 spread must not read as €72).
          const gap = best.receiveAmount - worst.receiveAmount;
          return fmtMoney(to, gap, gap >= 100 ? 0 : 2);
        }
        case "SPREAD_PCT":
          // "4.6%": how much more the top payout delivers than the lowest-ranked.
          return `${(((best.receiveAmount - worst.receiveAmount) / worst.receiveAmount) * 100).toFixed(1)}%`;
        case "PROVIDER_TALLY":
          return String(rows.length);
      }
      return match;
    },
  );

  out = out.replace(/\{\{MID_RATE:([A-Z]{3}):([A-Z]{3})\}\}/g, (match, from: string, to: string) => {
    const rate = getMidMarketRate(from, to);
    return rate > 0 ? fmtRate(rate) : match;
  });

  out = out.replace(
    /\{\{MID_RECEIVE:([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, from: string, to: string, amt: string) => {
      const rate = getMidMarketRate(from, to);
      return rate > 0 ? fmtMoney(to, rate * Number(amt)) : match;
    },
  );

  // {{PAYOUT_GAP:USD:INR}} "8.5%" — on the median day of the history, how much
  // more the provider that delivered the most paid than the one that delivered
  // the least, at the 100-unit send the history keeps (build-payout-gaps.ts).
  // Say "on a $100 send" beside it: on 2026-12-13 the $1,000 gap on the same
  // routes was about half ({{SPREAD_PCT:…:1000}} is the live one).
  out = out.replace(
    /\{\{PAYOUT_GAP(_DAYS|_PERIOD)?:([A-Z]{3}):([A-Z]{3})\}\}/g,
    (match, kind: string | undefined, from: string, to: string) => {
      const g = PAYOUT_GAPS[`${from}_${to}`];
      if (!g) return unmeasuredRoute(match, from, to);
      if (kind === "_DAYS") return g.days.toLocaleString("en-US");
      if (kind === "_PERIOD") {
        const [a, b] = [longDate(g.from), longDate(g.to)];
        return a.slice(-4) === b.slice(-4) ? `${a.slice(0, -5)} – ${b}` : `${a} – ${b}`;
      }
      return `${g.gapPct.toFixed(1)}%`;
    },
  );

  // {{AVG_MARKUP_PCT:xe}} -> "0.62%": the same median, figure only. The full
  // token's fixed tail ("median across the N corridors we quote it on") is
  // repeated wording wherever it appears, so a page quoting a margin several
  // times, or in its own phrasing, uses this.
  out = out.replace(/\{\{AVG_MARKUP_PCT:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const m = MEASURED_MARKUPS.get(slug);
    if (!m || m.corridors < 3) return unmeasured(match, slug);
    return `${m.markupMedianPct.toFixed(2)}%`;
  });

  out = out.replace(/\{\{AVG_MARKUP:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const m = MEASURED_MARKUPS.get(slug);
    if (!m || m.corridors < 3) return unmeasured(match, slug);
    // Median, not mean — see MeasuredMarkup.markupMedianPct. A provider whose
    // benchmark is unreliable on a few exotic corridors (USD→NGN reads −3.16%)
    // gets misdescribed by the mean, and this token renders straight into
    // reader-facing prose on the highest-traffic guides.
    const scope = `median across the ${m.corridors.toLocaleString()} corridor${m.corridors === 1 ? "" : "s"} we quote it on`;
    return m.markupMedianPct < 0.05
      ? `effectively nil ${scope}`
      : `${m.markupMedianPct.toFixed(2)}% ${scope}`;
  });

  out = out.split("{{QUOTE_DATE}}").join(renderQuoteDate());
  out = out.split("{{RATINGS_DATE}}").join(renderRatingsDate());
  return out;
}

/** Add review links to exact provider-name cells, never implied recommendations.
 * Authored tables can contain historical research or methodology. Outbound
 * actions belong only to explicitly authored or generated shopping tables.
 */
const LINKABLE = new Map<string, string>(
  REMITTANCE_INDEX.providers
    .filter((p) => p.kind === "specialist")
    .map((p) => [p.name.toLowerCase(), p.slug] as const),
);

function linkifyTableProviders(html: string): string {
  if (!html.includes("<td")) return html;
  // Match the whole cell, including any markup inside it — these names are
  // usually wrapped in <strong> and sometimes already linked to a review, and
  // an exact text match against the raw innerHTML misses both.
  return html.replace(/<td([^>]*)>([\s\S]{0,120}?)<\/td>/g, (match, attrs: string, inner: string) => {
    if (/smc-send/.test(inner)) return match;               // already actioned
    if (/href="\/(?:go|out)\//.test(inner)) return match;   // already affiliate-linked
    const text = inner.replace(/<[^>]+>/g, "").trim();
    const slug = LINKABLE.get(text.toLowerCase());
    // A review link only where Google may index the review (CLAUDE.md rule 14).
    if (!slug || !companyPageRenders(slug) || !isLinkEligible(`/companies/${slug}`)) return match;
    if (/<a\b/i.test(inner)) return match;
    return `<td${attrs}><a href="/companies/${slug}">${inner}</a></td>`;
  });
}

/**
 * NOTE: the disclosure an editorial section about a paying sponsor carries
 * (the FTC asks for it beside the claim, not only in a footer). OFFER: the
 * sponsor's own offer in its words, with its conditions and a link to its
 * terms through /go (counted under the offer's creative). The offer is never
 * our price: comparisons keep the standard fee, and the copy says so.
 */
export function renderSponsorToken(kind: "OFFER" | "NOTE", slug: string): string {
  const sp = activeSponsorship(slug);
  if (!sp) return "";
  if (kind === "NOTE") {
    // Short on purpose: it repeats on every page that writes about the sponsor (rule 3).
    return `<p class="blog-footnote"><strong>Disclosure:</strong> ${sp.name} pays us for \u201cSponsored\u201d placements until ${longDate(sp.end)}. It has no say in this section or in the order of any comparison (<a href="/how-we-review">how we review</a>).</p>`;
  }
  const o = sp.offer;
  if (!o) return "";
  const href = getGoUrl(slug, { clickref: "guide_offer", ad: o.ad, page: o.page });
  // conditions open with "<Name>'s offer, for …", which the lead already says.
  const terms = o.conditions.replace(`${sp.name}'s offer, for`, "For");
  const where = o.countries.map((c) => ({ US: "the US", CA: "Canada" } as Record<string, string>)[c] ?? c).join(" or ");
  return `<p><strong>First transfer from ${where}:</strong> ${sp.name}'s offer is a ${o.text}. ${terms} <a href="${href}" target="_blank" rel="nofollow sponsored noopener">Offer terms</a> (checked ${longDate(o.verified)}). Our comparisons price its standard fee.</p>`;
}

export function renderDataTokens(html: string): string {
  let out = html;

  // Each table gets its OWN guard. The guards exist so an expensive renderer
  // only runs for copy that actually uses it, which means nesting one token
  // inside another's guard leaves it unresolved in any guide that does not
  // happen to use both — a literal "{{FOUR_WAY_COST_TABLE}}" in published
  // prose. check:assets catches exactly this, and did.
  if (out.includes("{{APP_RATINGS_TABLE}}")) {
    out = out.split("{{APP_RATINGS_TABLE}}").join(renderAppRatingsTable());
  }
  // {{APP_RATINGS_COUNT}} -> "16": the rows of that table, so prose that says
  // how many providers the store ratings cover names its own population
  // (THE THREE PROVIDER COUNTS in site-stats.ts) instead of a bare "16".
  out = out.split("{{APP_RATINGS_COUNT}}").join(String(appRatings.length));

  if (out.includes("{{FOUR_WAY_COST_TABLE}}")) {
    out = out.split("{{FOUR_WAY_COST_TABLE}}").join(renderFourWayCostTable());
  }

  // {{BANK_WIN_LIST:hsbc}} -> "AUD\u2192NZD $100, GBP\u2192ZAR $100, GBP\u2192ZAR $1,000"
  // Named corridors, not just a count — same differentiator as LEAD_PAIRS,
  // applied to the bank-comparison data.
  out = out.replace(/\{\{BANK_WIN_LIST:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const wins = getBankCorridorQuotes(slug).filter((q) => q.lossPct < 0);
    if (!wins.length) return match;
    return wins
      .map((w) => `${w.sendCurrency}\u2192${w.receiveCurrency} $${w.sendAmount.toLocaleString()}`)
      .join(", ");
  });

  // {{BANK_MEDIAN:chase}} -> "5.85%", {{BANK_CORRIDORS:chase}} -> "5",
  // {{BANK_WORST:chase}} -> "USD\u2192PKR" (the corridor with the largest measured
  // loss vs the best digital alternative), {{BANK_WINS:hsbc}} -> "0".
  //
  // Backs the /banks/* editorial in bank-comparisons-derived medians, per the
  // same mean-trap rule as everywhere else on the site.
  out = out.replace(/\{\{(BANK_MEDIAN|BANK_CORRIDORS|BANK_WORST|BANK_WINS):([a-z0-9-]+)\}\}/g, (match, kind: string, slug: string) => {
    const stats = getBankAggregateStats(slug);
    // A bank no feed quotes this build is a data gap, not a typo (the BMO class,
    // 2026-12-12): drop the claim; an unknown slug still fails check:assets.
    if (!stats.corridorCount) return unmeasured(match, slug);
    switch (kind) {
      case "BANK_MEDIAN":
        return `${stats.medianLossPct.toFixed(2)}%`;
      case "BANK_CORRIDORS":
        return String(stats.corridorCount);
      case "BANK_WINS":
        return String(stats.winCount);
      case "BANK_WORST": {
        const w = stats.largestLossExample;
        return w ? `${w.sendCurrency}\u2192${w.receiveCurrency}` : unmeasured(match, slug);
      }
    }
    return match;
  });

  // {{RATE_STORY:USD:INR}} -> one of four genuinely different sentence
  // architectures, chosen by what the corridor's own 91+-day history actually
  // shows — not the same template with blanks filled in. The axis that picks
  // the shape is real: whether the corridor is volatile or stable (the gap
  // between the best and worst payout day's distance from the period average,
  // split at the site-wide median of 4.5pp) crossed with whether today sits in
  // a favourable or unfavourable tier of that range. A volatile corridor with
  // good timing today gets a "this moves, and today is one of the better days"
  // structure; a stable corridor with poor timing gets "this barely moves, so
  // waiting buys you little" — different claims, different sentence shapes,
  // because the underlying facts genuinely differ.
  //
  // WHY THIS ISN'T A "RATE SPREAD" CLAIM (kept from the first version)
  // rate-insights.json's bestRate/worstRate are the RATE ON THE DAY THAT HAD
  // THE BEST/WORST RECEIVE AMOUNT (build-rate-insights.ts picks the day by
  // receiveAmount, which bundles rate and fee, then reports that day's rate) —
  // so the worst-payout day's rate is not guaranteed to be numerically lower
  // than the best-payout day's rate. Confirmed on USD-PKR: worstRate (279.65)
  // > bestRate (278.45), because MoneyGram's "worst" day had a fee that
  // outweighed a nominally decent rate. Every branch below compares each
  // day's rate to the PERIOD AVERAGE instead, which is a valid same-basis
  // comparison regardless of which direction the fee effect runs, and states
  // "best/worst-value day" rather than implying a clean rate extreme.
  out = out.replace(/\{\{RATE_STORY:([A-Z]{3}):([A-Z]{3})\}\}/g, (match, from: string, to: string) => {
    const insight = getRateInsight(from, to);
    if (!insight || insight.totalDays < 30) return match;
    const { stats, level } = insight;
    const bestVsAvg = ((stats.bestRate - stats.avgRate) / stats.avgRate) * 100;
    const worstVsAvg = ((stats.worstRate - stats.avgRate) / stats.avgRate) * 100;
    const gap = Math.abs(bestVsAvg - worstVsAvg);
    // Sanity ceiling, not just a floor. The organic distribution across 1,026
    // corridors has p75 at 7.1pp and a max of ~10pp outside a handful of
    // clustered outliers: 8 corridors (all AED/SAR-origin into INR/BDT/PHP/PKR)
    // sit at 150-161pp, and a second cluster (all BOB-destination) sits at
    // 55-68pp — both patterns are too systematic (same currency on one side,
    // every time) to be real volatility rather than a scraper/unit artifact on
    // that specific currency. Below 30pp comfortably covers every corridor that
    // looks organic; above it, decline to publish a number rather than assert
    // a swing the data can't actually support.
    if (gap > 30) return match;
    const volatile = gap >= 4.5;
    const favourable = level === "great" || level === "good";
    const bestProv = providerName(stats.bestRateProvider);
    const worstProv = providerName(stats.worstRateProvider);
    const bestDate = longDate(stats.bestRateDate);
    const worstDate = longDate(stats.worstRateDate);
    const gapStr = gap.toFixed(1);

    // Fixed wording kept to a few words (2026-09-25): these sentences render
    // on hundreds of corridor pages, and their long fixed tails ("the bigger
    // lever here is which provider you pick…") were repeated text. The data —
    // days, dates, providers, spread, tier — is what each page contributes.
    //
    // 2026-09-26: the record now closes the sentence and no longer opens on
    // "over N days since <date>" — both values are the same on every corridor
    // (one tracking start), so that clause plus each variant's fixed tail ran
    // straight into the next section heading as one long shared passage.
    const record = `Best payout day ${bestProv} (${bestDate}), worst ${worstProv} (${worstDate})`;
    if (volatile && favourable) {
      return `A volatile pair: ${gapStr} points apart; today is "${level}", the better half. ${record}.`;
    }
    if (volatile && !favourable) {
      return `A volatile pair: ${gapStr} points apart; today is only "${level}" — waiting may pay. ${record}.`;
    }
    if (!volatile && favourable) {
      return `A steady pair: just ${gapStr} points apart; today's "${level}" is typical. ${record}.`;
    }
    return `A steady pair: just ${gapStr} points apart; today reads "${level}". ${record}.`;
  });



  // {{LEAD_PAIRS:wise}} -> "AED→INR, AED→KES, GBP→AUD, USD→PKR and 40 more"
  //
  // Distinct from the existing {{LEADS:slug}}, which renders the COUNT
  // ("44 of the 212 corridors we can compare"). This one names them.
  //
  // The competitive gap this closes: Monito's Wise review says it is "less
  // competitive on many remittance corridors — particularly parts of Latin
  // America, Africa and Southeast Asia" and never names one. Naming the
  // corridors a provider actually led, from corridor-leaders.json, is a claim
  // no comparison site currently makes, and it links the evidence to the
  // corridor pages that carry it.
  out = out.replace(/\{\{LEAD_PAIRS:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const pairs = Object.entries(CORRIDOR_LEADERS)
      .filter(([, v]) => (v as { slug: string }).slug === slug)
      .map(([pair]) => pair.replace("-", "\u2192"))
      .sort();
    if (!pairs.length) return unmeasured(match, slug);
    const shown = pairs.slice(0, 4).join(", ");
    return pairs.length > 4 ? `${shown} and ${pairs.length - 4} more` : shown;
  });

  // {{AVGCOST:wise}} -> "1.75%", {{COSTCORRIDORS:wise}} -> "340",
  // {{SMALLCOST:wise}} -> "7.77%", {{BIGCOST:wise}} -> "1.75%",
  // {{SMALLPENALTY:wise}} -> "6.02pp".
  //
  // The amount-tier figures are the ones no competitor publishes: every review
  // site recommends Wise flatly, and none of them tells a reader sending $100
  // that it costs 7.77% there against 1.75% at $1,000. A provider below the
  // tier index's 20-quote-per-tier minimum resolves nothing, so a small-transfer
  // claim cannot be made about a provider we have not measured at both tiers.
  out = out.replace(
    /\{\{(AVGCOST|COSTCORRIDORS|SMALLCOST|BIGCOST|SMALLPENALTY):([a-z0-9-]+)\}\}/g,
    (match, kind: string, slug: string) => {
      if (kind === "AVGCOST" || kind === "COSTCORRIDORS") {
        const row = REMITTANCE_INDEX.providers.find((p) => p.slug === slug);
        if (!row) return unmeasured(match, slug);
        return kind === "AVGCOST" ? `${row.avgCostPct.toFixed(2)}%` : String(row.corridors);
      }
      const tier = AMOUNT_TIER_INDEX.rows.find((r) => r.slug === slug);
      if (!tier) return unmeasured(match, slug);
      switch (kind) {
        case "SMALLCOST":
          return `${tier.costSmallPct.toFixed(2)}%`;
        case "BIGCOST":
          return `${tier.costHeadlinePct.toFixed(2)}%`;
        case "SMALLPENALTY":
          return `${tier.deltaPp.toFixed(2)}pp`;
      }
      return match;
    },
  );

  // {{LED:wise}} -> "23 of 97", {{LEADRATE:wise}} -> "23.7%",
  // {{WINRATE:wise}} -> "21.7%", {{SHORTFALL:wise}} -> "3.05%".
  //
  // The comparison editorial quotes each provider's measured record, and a win
  // rate without its denominator is the whole trap: OFX's 12.8% is measured on
  // five corridors and Wise's 32.4% on 128, so the smaller number is the better
  // one. LED renders the denominator with the figure so the two cannot be
  // separated in prose, and all of them read from the consistency index rather
  // than being typed into copy that would go stale silently.
  //
  // TWO DIFFERENT PERCENTAGES — never set one beside the other's fraction.
  //   LEADRATE  corridors led / corridors quoted: the share of the "X of Y" that
  //             {{LED}} prints, computed from the same two integers, so
  //             "led {{LED}} — {{LEADRATE}} of them" is always arithmetic.
  //   WINRATE   contested DAYS won / contested days quoted — the "win rate"
  //             column on /provider-consistency. It is NOT LED's share: Wise led
  //             23 of 97 corridors (23.7%) while winning 21.7% of its days.
  //             Prose must say so: "won {{WINRATE}} of the days it quoted".
  // /companies/wise printed "led 23 of 97 … a 21.7% win rate" until 2026-10-08
  // (round-3 brief §4.3: 23/97 = 23.7%), because WINRATE sat where LEADRATE
  // belonged. Every editorial sentence pairing LED with a percentage now uses
  // LEADRATE, and WINRATE only ever appears worded as days.
  out = out.replace(/\{\{(LED|LEADRATE|WINRATE|SHORTFALL):([a-z0-9-]+)\}\}/g, (match, kind: string, slug: string) => {
    const row = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
    if (!row) return unmeasured(match, slug);
    switch (kind) {
      case "LED":
        return `${row.corridorsLed} of ${row.corridorsQuoted}`;
      case "LEADRATE":
        return row.corridorsQuoted > 0
          ? `${((row.corridorsLed / row.corridorsQuoted) * 100).toFixed(1)}%`
          : unmeasured(match, slug);
      case "WINRATE":
        return `${row.winRate.toFixed(1)}%`;
      case "SHORTFALL":
        return `${row.avgShortfallPct.toFixed(2)}%`;
    }
    return match;
  });

  // {{TRUSTPILOT:wise}} -> "4.3/5 (299K reviews)"
  out = out.replace(/\{\{TRUSTPILOT:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const rendered = renderTrustpilot(slug);
    return rendered || unmeasured(match, slug);
  });

  // {{APP_SCORES:remitly}} -> "4.9 App Store / 4.8 Google Play"
  out = out.replace(/\{\{APP_SCORES:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const rendered = renderAppScores(slug);
    return rendered || unmeasured(match, slug);
  });

  // Coverage counts. Article prose used to hand-type these ("50+ providers
  // across 80+ corridors"), which produced four different provider counts and
  // a corridor count 10x below the truth. These read from site-stats, so a
  // sentence written today still describes the site a year from now.
  // The three provider counts (site-stats.ts, THE THREE PROVIDER COUNTS):
  // {{PROVIDER_COUNT}} -> "90+"        counter 1, providers we track
  // {{ROUTE_PROVIDERS:USD,GBP:PKR}}   counter 2, "14 providers" quoting the route
  // {{REVIEWED_COUNT}} -> "53"         counter 3, providers we have reviewed
  out = out.split("{{PROVIDER_COUNT}}").join(atLeast(SITE_STATS.liveProviders));
  out = out.split("{{REVIEWED_COUNT}}").join(String(SITE_STATS.reviewedProviders));
  out = resolveRouteProviderTokens(out);
  out = out.split("{{CORRIDOR_COUNT}}").join(atLeast(SITE_STATS.comparableCorridors));
  out = out.split("{{CURRENCY_COUNT}}").join(atLeast(SITE_STATS.currencies));
  // Mirrors the scrape cron. Copy stating a refresh interval should read this
  // rather than hand-typing "every 6 hours" and drifting from the workflow.
  out = out.split("{{REFRESH_HOURS}}").join(String(SITE_STATS.refreshHours));
  // {{CONSISTENCY_PROVIDERS}} -> "66". The size of the consistency index, which
  // is smaller than {{PROVIDER_COUNT}}: it counts only providers with enough
  // comparable quote-days to rank. Two guides hand-typed "66" next to TapTap's
  // third place, so the sentence would have survived the index growing.
  out = out.split("{{CONSISTENCY_PROVIDERS}}").join(String(CONSISTENCY_ROWS.length));

  // Business-scoped league table. {{QUOTE_TABLE}} ranks EVERY provider quoting a
  // route, which is right for a remittance page and wrong for a B2B one: on
  // USD->INR at $5,000 it puts Remitly first and on GBP->EUR TapTap Send, both
  // consumer remittance apps that a business is not paying suppliers through.
  // business-fx-index.ts already curates the providers that actually serve
  // business senders and excludes those apps deliberately; this reuses that
  // decision rather than re-deriving it.
  // {{BUSINESS_QUOTE_TABLE:USD:INR:5000}}
  out = out.replace(
    /\{\{BUSINESS_QUOTE_TABLE:([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, from: string, to: string, amt: string) => {
      const allowed = new Set<string>(BUSINESS_FX_SLUGS);
      const rows = quotesFor(from, to, Number(amt)).filter((q) => allowed.has(q.providerSlug));
      if (rows.length < 2) {
        // The {{QUOTE_TABLE}} thin-route answer, which this token missed: on
        // 2026-12-07 hiding Instarem left CAD->USD at C$5,000 with OFX alone and
        // the unresolved token failed check:assets. One provider is not a
        // comparison, so say why there is no table and link the live route. An
        // unknown pair still stays unresolved so the build catches a typo.
        if (!knownPair(from, to)) return match;
        if (!unpricedLogged.has(match)) {
          unpricedLogged.add(match);
          console.warn(`[ratings-tokens] ${from}→${to} has ${rows.length} business-FX quote(s), fewer than 2, for ${match}; a note replaces the table this build`);
        }
        return (
          `<p>Fewer than two of the business-FX providers we track are quoting ${from} to ${to} at this amount in our latest data, ` +
          `so we don't rank them here. <a href="${compareHashHref(from, to, Number(amt))}">See the current quotes for this route</a>.</p>`
        );
      }
      const body = rows
        .map((q, i) => {
          const label = providerLink(q.providerSlug);
          const medal = i === 0 ? "🥇 " : i === 1 ? "🥈 " : i === 2 ? "🥉 " : "";
          const send = `<a href="${goHref(q.providerSlug, from, to, Number(amt))}" target="_blank" rel="noopener noreferrer nofollow sponsored" class="smc-send">Send</a>`;
          return `<tr><td>${medal}<strong>${label}</strong></td><td>${fmtMoney(from, q.fee)}</td><td>${fmtRate(q.exchangeRate)}</td><td>${i === 0 ? "<strong>" : ""}${fmtMoney(to, q.receiveAmount, 0)}${i === 0 ? "</strong>" : ""}</td><td>${send}</td></tr>`;
        })
        .join("");
      return `<div class="overflow-x-auto"><table><thead><tr><th>Provider</th><th>Fee</th><th>Rate</th><th>They receive</th><th><span class="sr-only">Send</span></th></tr></thead><tbody>${body}</tbody></table></div>`;
    },
  );

  // What choosing a provider over the cheapest costs across a year of monthly
  // transfers. Promo guides compare one-off sign-up offers and never price the
  // eleven transfers after it, which is where the money actually goes: a $25
  // welcome credit against a rate gap repeated twelve times is not a comparison
  // anyone has run. Renders the per-transfer gap and the annual total together,
  // because the annual figure alone reads as a scare number.
  // {{TWELVE_TRANSFER_GAP:ria:USD:INR:1000}} -> "₹1,593 per transfer — ₹19,114 over twelve"
  out = out.replace(
    /\{\{TWELVE_TRANSFER_GAP:([a-z0-9-]+):([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g,
    (match, slug: string, from: string, to: string, amt: string) => {
      const q = quotesFor(from, to, Number(amt));
      if (q.length < 2) return match;
      const row = q.find((x) => x.providerSlug === slug);
      if (!row) return match;
      const gap = q[0].receiveAmount - row.receiveAmount;
      if (gap <= 0) return "nothing — it is the cheapest on this route today";
      return `${fmtMoney(to, gap, 0)} per transfer — ${fmtMoney(to, gap * 12, 0)} over twelve`;
    },
  );
  if (out.includes("{{IBAN_FORMAT_TABLE}}")) {
    out = out.split("{{IBAN_FORMAT_TABLE}}").join(renderIbanFormatTable());
  }
  if (out.includes("{{IBAN_LENGTH_RANGE}}")) {
    out = out.split("{{IBAN_LENGTH_RANGE}}").join(renderIbanLengthRange());
  }
  if (out.includes("{{IBAN_COUNTRY_COUNT}}")) {
    out = out.split("{{IBAN_COUNTRY_COUNT}}").join(String(IBAN_ROWS.length));
  }
  if (out.includes("{{BANK_DETAILS_TABLE}}")) {
    out = out.split("{{BANK_DETAILS_TABLE}}").join(renderBankDetailsTable());
  }

  // Bank-vs-specialist gap. The cheapest-transfer guide asserted specialists
  // were "80-95% cheaper than traditional banks" — a number nothing on the site
  // produced. The Remittance Cost Index, computed from the same quote set,
  // measures roughly $55 against $30 per $1,000 sent, i.e. 46%. These tokens make the
  // guide quote the measurement, and the gap moves with the data.
  // {{BANK_SAVINGS_PCT}} -> "46%"
  // Corridors a provider actually leads. Guides carried unqualified "X is
  // consistently cheapest" lines that the site's own consistency index
  // contradicts — Wise leads 44 of 212 comparable corridors, the most of any
  // provider but a fifth of them. This renders the denominator with the
  // numerator so the sentence cannot be read as "cheapest everywhere".
  // {{LEADS:wise}} -> "44 of the 212 corridors we can compare"
  // {{LEADS_SHORT:wise}} -> "49 of 216": numerator and denominator without the
  // shared tail, for pages that phrase the claim themselves.
  out = out.replace(/\{\{LEADS_SHORT:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const row = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
    if (!row) return unmeasured(match, slug);
    return `${row.corridorsLed} of ${CONSISTENCY_INDEX.comparableCorridors}`;
  });

  out = out.replace(/\{\{LEADS:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const row = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
    if (!row) return unmeasured(match, slug);
    return `${row.corridorsLed} of the ${CONSISTENCY_INDEX.comparableCorridors} corridors we can compare`;
  });

  // Who leads overall, and where a provider ranks — never typed. Two guides
  // said "Wise leads more corridors than any other provider" for two weeks
  // after TapTap Send took the lead (2026-10-03), and one printed TapTap's 61
  // corridors as "second only to Wise" beside Wise's 23. A sentence about the
  // leader or a rank reads these, so a change of leader rewrites it.
  // {{TOP_LEADER}}      -> "TapTap Send"
  // {{TOP_LEADS}}       -> "61 of the 213 corridors we can compare" (as {{LEADS}})
  // {{LEAD_RANK:wise}}  -> "the fourth-most of any provider"; the leader reads
  //                        "the most of any provider", a tie "the joint …".
  //                        A provider leading none drops the claim (unmeasured).
  // {{ROTATION_RATE}}   -> "29%": corridors where today's cheapest is not the
  //                        usual winner. Five guides typed "about a quarter".
  out = out.split("{{TOP_LEADER}}").join(TOP_LEADER.providerName);
  out = out.split("{{TOP_LEADS}}").join(
    `${TOP_LEADER.corridorsLed} of the ${CONSISTENCY_INDEX.comparableCorridors} corridors we can compare`,
  );
  out = out.split("{{ROTATION_RATE}}").join(`${ROTATION_RATE}%`);
  out = out.replace(/\{\{LEAD_RANK:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    // Ranked among the providers we show: a hidden one (Instarem, suspended
    // 2026-12-03) still holds leads in the 91-day record, and counting it made
    // LemFi "the third-most" on a page that lists it second (2026-12-13).
    const shown = CONSISTENCY_ROWS.filter((r) => !HIDDEN_PROVIDER_SLUGS.has(r.providerSlug));
    const row = shown.find((r) => r.providerSlug === slug);
    if (!row || row.corridorsLed === 0) return unmeasured(match, slug);
    const ahead = shown.filter((r) => r.corridorsLed > row.corridorsLed).length;
    const tied = shown.some((r) => r !== row && r.corridorsLed === row.corridorsLed);
    const words = ["", "second-", "third-", "fourth-", "fifth-", "sixth-", "seventh-", "eighth-", "ninth-", "tenth-"];
    const n = ahead + 1;
    const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
    const ordinal = ahead < words.length ? words[ahead] : `${n}${suffix}-`;
    return `the ${tied ? "joint " : ""}${ordinal}most of any provider`;
  });

  // {{LEADER_MAP}} -> a table of providers by corridors led, with examples.
  //
  // "Best money transfer app" has no single answer and the site's own data says
  // so: the top provider leads 44 of 216 corridors, a fifth of them. A ranked
  // list of six apps implies one winner; this shows the territory each one
  // actually holds, which is both the honest answer and the more useful one for
  // a reader who only cares about their own route.
  //
  // Complete by construction — every provider leading 5+ corridors appears, in
  // order. It is NOT a curated set, so it cannot be tuned to favour a partner:
  // whoever leads most appears first, and a provider that stops leading drops
  // out on the next build.
  out = out.split("{{LEADER_MAP}}").join((() => {
    const byProvider = new Map<string, { name: string; corridors: string[] }>();
    for (const [pair, v] of Object.entries(corridorLeaders as Record<string, { slug: string; name: string }>)) {
      const entry = byProvider.get(v.slug) ?? { name: v.name, corridors: [] };
      entry.corridors.push(pair);
      byProvider.set(v.slug, entry);
    }
    const rows = [...byProvider.values()]
      .filter((e) => e.corridors.length >= 5)
      .sort((a, b) => b.corridors.length - a.corridors.length)
      .map((e) => {
        const examples = e.corridors.slice(0, 3).map((c) => c.replace("-", " → ")).join(", ");
        return `<tr><td>${e.name}</td><td>${e.corridors.length}</td><td>${examples}</td></tr>`;
      })
      .join("");
    if (!rows) return "";
    return `<div class="overflow-x-auto"><table><thead><tr><th>Provider</th><th>Corridors it leads</th><th>Examples</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  })());

  // {{UNANIMOUS_LEAD:slug}} -> "10 corridors — including EUR → CNY, GBP → CNY
  // and USD → MYR — where it delivered the most on every one of the last 91 days
  // we could compare".
  //
  // A provider that wins EVERY contested day on a corridor is making a far
  // stronger claim than "consistently competitive", and until now nothing said
  // it. TapTap Send does this on 10 corridors; the guides described it with
  // adjectives instead, and one of those adjectives ("consistently at or near
  // the top") was false on the corridor it was written about. This renders the
  // count and names examples, so the highlight is earned rather than asserted.
  //
  // Deliberately requires a FULL sweep (wins === contestedDays). "Nearly always"
  // is a different and weaker claim; if it is wanted, give it its own token
  // rather than loosening this one.
  out = out.replace(/\{\{UNANIMOUS_LEAD:([a-z0-9-]+)\}\}/g, (match, slug: string) => {
    const rows = Object.entries(corridorLeaders as Record<string, { slug: string; wins: number; contestedDays: number }>)
      .filter(([, v]) => v.slug === slug && v.wins === v.contestedDays && v.contestedDays > 0)
      .sort((a, b) => b[1].contestedDays - a[1].contestedDays);
    if (rows.length < 2) return unmeasured(match, slug);
    const days = rows[0][1].contestedDays;
    const examples = rows.slice(0, 3).map(([pair]) => pair.replace("-", " → ")).join(", ");
    return `${rows.length} corridors — including ${examples} — where it delivered the most on every one of the last ${days} days we could compare`;
  });

  // {{CORRIDOR_LEADER:USD:INR}} -> "Ria Money Transfer, which led on 73 of the
  // last 91 days we could compare"
  //
  // Guides asserted a standing winner from memory — "Wise almost always delivers
  // the most rupees" on a corridor Ria led 73 of 91 days. This states the
  // measured record instead, and recomputes it every build, so the claim cannot
  // drift the way a hand-typed one does. It is also the stronger sentence: a
  // dated count from 125k observations beats an adjective.
  //
  // Unresolvable on purpose when we hold no record: check-assets fails the build
  // on a literal "{{", so a corridor that loses coverage stops the deploy rather
  // than shipping a confident claim with nothing behind it.
  out = out.replace(/\{\{CORRIDOR_LEADER:([A-Z]{3}):([A-Z]{3})\}\}/g, (match, from: string, to: string) => {
    const row = (corridorLeaders as Record<string, { name: string; wins: number; contestedDays: number; windowDays: number }>)[`${from}-${to}`];
    if (!row) return match;
    return `${row.name}, which led on ${row.wins} of the last ${row.contestedDays} days we could compare`;
  });

  // {{CORRIDOR_LEADER_SHORT:GBP:NGN}} -> "Remitly (29 of 91 days)": the same
  // record as {{CORRIDOR_LEADER}}, short enough for a table cell. The long form
  // repeated in a table puts one identical clause on every row (2026-09-29).
  out = out.replace(/\{\{CORRIDOR_LEADER_SHORT:([A-Z]{3}):([A-Z]{3})\}\}/g, (match, from: string, to: string) => {
    const row = (corridorLeaders as Record<string, { name: string; wins: number; contestedDays: number }>)[`${from}-${to}`];
    if (!row) return match;
    return `${row.name} (${row.wins} of ${row.contestedDays} days)`;
  });

  // {{LEAD_RECORD:taptap-send:CAD:INR}} -> "the most frequent leader on this
  // route in our quotes (43 of the last 91 days)" while that provider leads,
  // else "priced on this route in our quotes, where the most frequent leader is
  // Wise (60 of 91 days)". Written after "{Provider} is". A sentence that names
  // a provider beside {{CORRIDOR_LEADER}} contradicts itself the day another
  // provider takes the lead; this one stays true either way (2026-09-29).
  out = out.replace(/\{\{LEAD_RECORD:([a-z0-9-]+):([A-Z]{3}):([A-Z]{3})\}\}/g, (match, slug: string, from: string, to: string) => {
    const row = (corridorLeaders as Record<string, { name: string; slug: string; wins: number; contestedDays: number }>)[`${from}-${to}`];
    if (!row) return match;
    return row.slug === slug
      ? `the most frequent leader on this route in our quotes (${row.wins} of the last ${row.contestedDays} days)`
      : `priced on this route in our quotes, where the most frequent leader is ${row.name} (${row.wins} of ${row.contestedDays} days)`;
  });

  out = out.split("{{BANK_SAVINGS_PCT}}").join(`${bankSavingsPct()}%`);
  out = out.split("{{BUSINESS_SAVINGS_PCT}}").join(`${businessSavingsPct()}%`);
  out = out
    .split("{{BUSINESS_BANK_COST_PCT}}")
    .join(`${businessFx().bankAvgCostPct.toFixed(2)}%`);
  out = out
    .split("{{BUSINESS_SPECIALIST_COST_PCT}}")
    .join(`${businessFx().specialistAvgCostPct.toFixed(2)}%`);
  out = out.split("{{AVG_BANK_COST}}").join(`$${REMITTANCE_INDEX.avgBankCost.toFixed(2)}`);
  out = out.split("{{AVG_SPECIALIST_COST}}").join(`$${REMITTANCE_INDEX.avgSpecialistCost.toFixed(2)}`);

  // Delivery speed: archived promises and our timed test transfers (delivery-speed.ts).
  out = renderSpeedTokens(out);

  out = out.replace(/\{\{CASH_PICKUP:([a-z0-9-]+):([A-Z]{3}):([A-Z]{3}):(\d+)\}\}/g, (match, slug: string, from: string, to: string, amt: string) =>
    renderCashPickupToken(match, slug, from, to, Number(amt)),
  );

  // {{SPONSOR_OFFER:western-union}}, {{SPONSOR_NOTE:western-union}}: a paying
  // sponsor's own offer and our disclosure, read from sponsorships.ts, so a
  // guide never prints an offer past its term or a disclosure for a sponsor
  // that has stopped paying. Both render nothing outside the term.
  out = out.replace(/\{\{SPONSOR_(OFFER|NOTE):([a-z0-9-]+)\}\}/g, (_m, kind: string, slug: string) =>
    renderSponsorToken(kind as "OFFER" | "NOTE", slug),
  );

  if (out.includes("{{")) out = renderQuoteTokens(out);
  if (out.includes(UNPRICED)) out = dropUnpricedClaims(out);

  // Last, so it sees tables emitted by the tokens above as well as authored ones.
  out = linkifyTableProviders(out);

  // Every body rendered through here links only to Google-eligible pages and
  // marks affiliate links nofollow sponsored (CLAUDE.md rule 14). A corridor
  // link that may not stay a link points at the same pair's comparison first.
  return gateBodyLinks(routeIneligibleCorridorLinks(out));
}
