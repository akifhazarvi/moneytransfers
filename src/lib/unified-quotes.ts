/**
 * Unified Quote Index
 *
 * Merges all scraped data sources into a single lookup with source priority
 * (lower number wins the dedup for the same provider+corridor+amount):
 *   1. Direct provider scrape (OFX, Instarem, Xoom, TapTap Send, Wise, ACE, …)
 *   2. Wise Comparison API (8-18 competitors per corridor, pure API)
 *   3. Monito comparison (covers 39 providers including Remitly, WU, Revolut, etc.)
 *   4. Rest — Exiap / TheCurrencyShop (JSON-LD, US+UK+AU corridors), gap-fill only
 *   5. RemitRoutes bridge — extra banks (BNP Paribas, HSBC, Chase, Santander,
 *      BMO, NAB, Crédit Agricole, …) on corridors we thinly cover, gap-fill only.
 *      Crypto rails from the same source are handled separately in crypto-rails.ts.
 *
 * Plus rate-only rows (NALA's feed: its own rates and its readings of
 * competitors, no fee): never ranked, shown labelled where a provider has no
 * priced quote on the route. See scripts/scrape-nala.ts.
 *
 * Also loads XE mid-market rates and Trustpilot ratings.
 */

// --- Raw data imports ---
import monitoQuotes from "@/data/scraped/monito-quotes.json";
import { implausibilityReason, isSelfConsistent, dropRateOutliers, dropCoveredGapFill, providersCoveredAboveGapFill, unreadTapTapFee } from "@/lib/quote-integrity";
import wiseComparisonQuotes from "@/data/scraped/wise-comparison-quotes.json";
import exiapQuotes from "@/data/scraped/exiap-quotes.json";
import ofxQuotes from "@/data/scraped/ofx-quotes.json";
import instaremQuotes from "@/data/scraped/instarem-quotes.json";
import xoomQuotes from "@/data/scraped/xoom-quotes.json";
import taptapsendQuotes from "@/data/scraped/taptapsend-quotes.json";
import wiseDirectQuotes from "@/data/scraped/wise-direct-quotes.json";
import aceQuotes from "@/data/scraped/ace-money-transfer-quotes.json";
import riaQuotes from "@/data/scraped/ria-quotes.json";
import remitlyQuotes from "@/data/scraped/remitly-quotes.json";
import pandaremitQuotes from "@/data/scraped/pandaremit-quotes.json";
import skyremitQuotes from "@/data/scraped/skyremit-quotes.json";
import lemfiQuotes from "@/data/scraped/lemfi-quotes.json";
import unplexQuotes from "@/data/scraped/unplex-quotes.json";
import remitroutesQuotes from "@/data/scraped/remitroutes-quotes.json";
import gulfQuotes from "@/data/scraped/gulf-quotes.json";
import westernUnionQuotes from "@/data/scraped/western-union-quotes.json";
import nalaRates from "@/data/scraped/nala-rates.json";
import xeRatesData from "@/data/scraped/xe-midmarket-rates.json";
import trustpilotData from "@/data/scraped/trustpilot-ratings.json";

// --- Normalized quote interface ---
export interface NormalizedQuote {
  provider: string;
  providerSlug: string;
  sendCurrency: string;
  receiveCurrency: string;
  sendAmount: number;
  fee: number;
  exchangeRate: number;
  receiveAmount: number;
  midMarketRate: number;
  markup: number; // percentage
  deliveryEstimate: string | null;
  source: string;
  sourcePriority: number; // lower = better (1=direct, 2=monito, 3=wise)
  dateCollected?: string;
  /** Short promo note (e.g. a better first-transfer rate) to surface on the
   * card. The comparison rate stays the standard rate; this only informs. */
  promoNote?: string;
  /** Set on rows in unrankedByCorridor: why the row is shown but not ranked. */
  unranked?: UnrankedReason;
  /** The source gave a rate but no fee (`feePublished: false`): `fee` is a 0
   * placeholder, `receiveAmount` is before any fee. Never ranked ("rate-only"),
   * and every renderer prints "fee not published" instead of "free". */
  feeUnknown?: boolean;
}

// --- Trustpilot ratings ---
// Note: score/stars/totalReviews/ratingLabel can be null for providers where
// the scrape failed or the provider has no reviews yet. Consumers must handle nulls.
export interface TrustpilotRating {
  slug: string;
  name: string;
  trustpilotDomain: string;
  score: number | null;
  totalReviews: number | null;
  ratingLabel: string | null;
  stars: number | null;
  dateCollected: string;
}

const trustpilotRatings = trustpilotData as TrustpilotRating[];

export const trustpilotIndex: Record<string, TrustpilotRating> = {};
for (const r of trustpilotRatings) {
  trustpilotIndex[r.slug] = r;
}

// --- XE mid-market rates (authoritative base rates) ---
const xeRates = xeRatesData as { baseCurrency: string; timestamp: string; rates: Record<string, number>; source: string };

export const midMarketRates: Record<string, number> = { USD: 1 };
if (xeRates.rates) {
  for (const [code, rate] of Object.entries(xeRates.rates)) {
    midMarketRates[code] = rate as number;
  }
}

export function getMidMarketRate(from: string, to: string): number {
  const fromRate = midMarketRates[from] || 1;
  const toRate = midMarketRates[to] || 1;
  return toRate / fromRate;
}

// --- Slug normalization ---
const SLUG_ALIASES: Record<string, string> = {
  "world-remit": "worldremit",
  "western_union": "western-union",
  westernunion: "western-union",
  "xe-money-transfer": "xe",
  "xe-money-transfer-fx": "xe",
  "revolut-money-transfer": "revolut",
  taptapsend: "taptap-send",
  "tap-tap-send": "taptap-send",
  "ria-money-transfer": "ria",
  "ria-financial": "ria",
  money_gram: "moneygram",
  "money-gram": "moneygram",
  "ace-money-transfer": "ace-money-transfer",
  "ace_money_transfer": "ace-money-transfer",
  "currency-fair": "currencyfair",
  "currency_fair": "currencyfair",
  "send-wave": "sendwave",
  "send_wave": "sendwave",
  "tor-fx": "torfx",
  "tor_fx": "torfx",
  "chase-bank": "chase",
  "state-bank-of-india": "sbi",
  "the-royal-bank-of-scotland": "rbs",
  "bank-of-america": "bank-of-america",
  "commonwealth-bank": "commonwealth-bank",
  "commonwealth-bank-of-australia": "commonwealth-bank",
  "national-australia-bank": "nab",
  "hsbc-australia": "hsbc",
  "lloyds-bank": "lloyds",
  "bank-of-scotland": "lloyds",
  "santander-uk": "santander",
  "starling-bank": "starling",
  "deutsche-bank": "deutsche-bank",
  "currencies-direct": "currencies-direct",
  pandaremit: "panda-remit",
  "panda-remit": "panda-remit",
  skyremit: "skyremit",
  "sky-remit": "skyremit",
};

function normalizeSlug(slug: string): string {
  return SLUG_ALIASES[slug] || slug;
}

// --- Normalize quotes from all sources ---
function normalizeQuote(
  raw: Record<string, unknown>,
  sourcePriority: number,
  defaultSource: string
): NormalizedQuote {
  const sendAmount = (raw.sendAmount as number) || 0;
  let fee = (raw.fee as number) || 0;
  // RemitRoutes' exchangeRate is ALL-IN (recipientGets / sendAmount) and its
  // "fee" was that same cost re-expressed against mid-market — fee% equalled
  // markup% on all 4,263 rows (2026-09-26). Treating it as a separate fee
  // deducted it twice and showed every bank on the feed at ~2x its real cost.
  // The scraper now writes fee 0; this covers files written before that.
  if (raw.source === "remitroutes-bridge") fee = 0;
  // A negative fee is never real pricing. 42 remitroutes-bridge rows (all ARS
  // corridors) carried values like -55.80, which through (sendAmount - fee) would
  // INFLATE the payout and could hand the provider a "cheapest" badge it has not
  // earned. Clamping to 0 is also what the source's own numbers support: that Western
  // Union AUD->ARS row states 223,460.90 received, and 200 * 1117.3045 reproduces it
  // exactly with no fee at all. Clamp rather than drop, and never in the direction
  // that overstates what the recipient gets.
  if (fee < 0) {
    fee = 0;
    restatedCounts.negativeFee = (restatedCounts.negativeFee ?? 0) + 1;
  }
  const exchangeRate = (raw.exchangeRate as number) || 0;
  let receiveAmount = (raw.receiveAmount as number) || 0;
  const fromCcy = (raw.sendCurrency as string) || "";
  const toCcy = (raw.receiveCurrency as string) || "";

  // TapTap's flat fees were stored as $0 until 2026-09-29, overstating what it
  // delivers on USD→INR and ~37 more pairs; restate with its published fee.
  const tapTapFee = unreadTapTapFee({ source: raw.source as string | undefined, sendCurrency: fromCcy, receiveCurrency: toCcy, fee });
  if (tapTapFee && exchangeRate > 0 && sendAmount > tapTapFee) {
    fee = tapTapFee;
    receiveAmount = (sendAmount - fee) * exchangeRate;
    restatedCounts.taptapFlatFee = (restatedCounts.taptapFlatFee ?? 0) + 1;
  }

  // Mid-market: use the value scraped alongside this quote when available;
  // otherwise fall back to the global mid-market table so markup can still
  // be computed for sources that don't include it (TapTap, Remitly, Wise direct).
  const midMarket = (raw.midMarketRate as number)
    || (fromCcy && toCcy ? getMidMarketRate(fromCcy, toCcy) : 0);

  // Calculate markup if we have mid-market rate
  let markup = (raw.markup as number) || 0;
  if (!markup && midMarket > 0 && exchangeRate > 0) {
    markup = Math.round(((midMarket - exchangeRate) / midMarket) * 10000) / 100;
  }

  // --- Normalize the fee convention so every row means the same thing. ---
  // Sources disagree about whether the transfer fee comes OUT of the send amount
  // or is charged ON TOP of it (OFX, and Ria/Xoom's raw APIs: the sender pays
  // sendAmount + fee and the recipient gets the full sendAmount converted).
  // Other sources deduct the fee first. (RemitRoutes, once cited here as the
  // fee-on-top case, is not: its rate already contains the cost — see above.)
  //
  // The site asks "you send X", so the comparable answer is what the recipient
  // gets for a total outlay of X — which is (X - fee) * rate under EITHER
  // convention. The engine already computes that, so rankings were never wrong;
  // but the stored receiveAmount was left in the source's own convention, making
  // 16.2% of rows disagree with their own fee/rate pair and any consumer that
  // reads the field directly (studies, exports) silently inconsistent.
  // Restate fee-on-top rows into the deducted convention here, so the dataset is
  // internally consistent rather than requiring every reader to know the source.
  if (fee > 0 && exchangeRate > 0 && sendAmount > 0 && receiveAmount > 0) {
    const feeOnTop = Math.abs(sendAmount * exchangeRate - receiveAmount) / receiveAmount <= 0.005;
    if (feeOnTop) {
      receiveAmount = Math.max(0, sendAmount - fee) * exchangeRate;
      restatedCounts.feeOnTop = (restatedCounts.feeOnTop ?? 0) + 1;
    }
  }

  // A residual few rows contradict themselves under BOTH conventions — e.g. a Ria
  // USD->INR row whose receive amount implies a rate of 96.33 against its own
  // stated 95.36. One of the fields is stale and we cannot tell which from the
  // row alone, but the engine prices from fee and rate, so those are the fields
  // that matter. Derive the receive amount from them rather than keep a stored
  // contradiction that any direct reader would surface as wrong data. Counted, not
  // silent, so a scraper regression still shows up in /scrape-debug.
  if (fee >= 0 && exchangeRate > 0 && sendAmount > 0 && receiveAmount > 0) {
    const expected = Math.max(0, sendAmount - fee) * exchangeRate;
    if (Math.abs(expected - receiveAmount) / receiveAmount > 0.02) {
      receiveAmount = expected;
      restatedCounts.contradictory = (restatedCounts.contradictory ?? 0) + 1;
    }
  }

  // First-transfer promo (e.g. Unplex): a better rate up to a small send cap.
  // We carry it as an informational note only — the comparison rate above stays
  // the standard rate so we never overstate what a sender actually receives.
  const firstTimeRate = raw.firstTimeRate as number | null | undefined;
  const firstTimeLimit = raw.firstTimeLimit as number | null | undefined;
  let promoNote: string | undefined;
  if (firstTimeRate && firstTimeRate > exchangeRate && firstTimeLimit) {
    promoNote = `First transfer rate ${firstTimeRate} ${toCcy} (up to ${firstTimeLimit} ${fromCcy})`;
  }

  return {
    provider: (raw.provider as string) || "",
    providerSlug: normalizeSlug(
      (raw.providerSlug as string) || ""
    ),
    sendCurrency: (raw.sendCurrency as string) || "",
    receiveCurrency: (raw.receiveCurrency as string) || "",
    sendAmount,
    fee: Math.round(fee * 100) / 100,
    exchangeRate,
    receiveAmount: Math.round(receiveAmount * 100) / 100,
    midMarketRate: midMarket,
    markup,
    deliveryEstimate:
      (raw.deliveryEstimate as string) ||
      null,
    source: (raw.source as string) || defaultSource,
    sourcePriority,
    dateCollected: typeof raw.dateCollected === "string" ? raw.dateCollected : undefined,
    ...(promoNote ? { promoNote } : {}),
    ...(raw.feePublished === false ? { feeUnknown: true } : {}),
  };
}

// --- Build unified index ---
// Key: "{sendCurrency}_{receiveCurrency}" → quotes[]
// Key: "{sendCurrency}_{receiveCurrency}_{amount}" → quotes[]

export const quotesByCorridor: Record<string, NormalizedQuote[]> = {};
export const quotesByCorridorAmount: Record<string, NormalizedQuote[]> = {};
export const allProviderSlugs = new Set<string>();
/** Rows rejected by the integrity guards, by reason — surfaced for /scrape-debug. */
export const quarantineCounts: Record<string, number> = {};
/**
 * Rows the integrity guards keep out of quotesByCorridor — every leader,
 * median and ranking reads that index — which generateQuotes still shows, as
 * collected, labelled and unranked. Owner decision 2026-10-12: never hide a
 * quote. Each row says why it is unranked:
 *   above-market  priced better than mid-market (quote-integrity beats-interbank)
 *   implausible   a fee or markup far outside any real price (fee-/markup-absurd)
 *   stale         more than 72h behind the freshest row (a scraper that stopped)
 *   rate-only     a rate with no fee (feeUnknown): a rate is not a price until
 *                 the fee is known, so it is never ranked (failure mode 13:
 *                 a missing fee is never priced at 0)
 * Not kept, because they are not quotes: rows with no rate, and the
 * mid-rate placeholders a scraper wrote when the provider gave no quote.
 */
export type UnrankedReason = "above-market" | "implausible" | "stale" | "rate-only";
export const unrankedByCorridor: Record<string, NormalizedQuote[]> = {};

function keepUnranked(q: NormalizedQuote, unranked: UnrankedReason): void {
  (unrankedByCorridor[`${q.sendCurrency}_${q.receiveCurrency}`] ??= []).push({ ...q, unranked });
}

/**
 * The most recent `dateCollected` across every quote we loaded, as YYYY-MM-DD.
 *
 * Pages that show users a "data updated" date MUST derive it from this, not from
 * file mtimes. The /compare templates previously stat()'d three filenames —
 * provider-quotes.json (which does not exist), mid-market-rates.json and
 * exchange-rates.json (both last written in March) — and so told readers the
 * comparison data was five months old while the quotes were same-day. On a fresh
 * deploy the same code reports the BUILD time instead, which is not the data date
 * either. Neither is a freshness signal; both are wrong data on the page.
 */
export let quoteDataDate: string | null = null;

/**
 * Rows whose stored receive amount we restated to keep the dataset internally
 * consistent, by reason. Exposed so a scraper regression is visible rather than
 * quietly absorbed — a jump here means a source changed its fee convention or
 * started emitting contradictory fields.
 */
export const restatedCounts: Record<string, number> = {};
export const providerNames: Record<string, string> = {};

function addQuotes(
  rawQuotes: unknown[],
  sourcePriority: number,
  defaultSource: string
) {
  for (const raw of rawQuotes) {
    const q = normalizeQuote(raw as Record<string, unknown>, sourcePriority, defaultSource);
    if (!q.sendCurrency || !q.receiveCurrency || !q.providerSlug) continue;
    if (q.receiveAmount <= 0 && q.exchangeRate <= 0) continue;

    // A row far older than the rest of the dataset is a scraper that stopped,
    // not a current quote — RemitRoutes shipped rows 213h old. Measured against
    // the FRESHEST row we hold rather than the wall clock, so a site-wide scrape
    // outage leaves the last good dataset in place instead of emptying every
    // comparison table.
    if (q.dateCollected && freshestCollectedMs - Date.parse(q.dateCollected) > STALE_AFTER_MS) {
      quarantineCounts.stale = (quarantineCounts.stale ?? 0) + 1;
      keepUnranked(q, "stale");
      continue;
    }

    // Quarantine rows that cannot be true (a rate beating interbank on a freely
    // floating currency, an absurd markup or fee). See quote-integrity.ts for
    // why self-inconsistent rows are deliberately NOT dropped here.
    const reason = implausibilityReason(q);
    if (reason) {
      quarantineCounts[reason] = (quarantineCounts[reason] ?? 0) + 1;
      if (reason === "beats-interbank") keepUnranked(q, "above-market");
      else if (reason === "fee-absurd" || reason === "markup-absurd") keepUnranked(q, "implausible");
      continue;
    }

    // A rate without a fee is shown, labelled, never ranked: it cannot enter
    // quotesByCorridor, which every leader, median and ranking reads.
    if (q.feeUnknown) {
      if (q.provider && !providerNames[q.providerSlug]) providerNames[q.providerSlug] = q.provider;
      quarantineCounts["rate-only"] = (quarantineCounts["rate-only"] ?? 0) + 1;
      keepUnranked(q, "rate-only");
      continue;
    }

    allProviderSlugs.add(q.providerSlug);
    if (q.provider && !providerNames[q.providerSlug]) {
      providerNames[q.providerSlug] = q.provider;
    }

    const collected = typeof (raw as Record<string, unknown>).dateCollected === "string"
      ? ((raw as Record<string, unknown>).dateCollected as string).slice(0, 10)
      : null;
    if (collected && (!quoteDataDate || collected > quoteDataDate)) quoteDataDate = collected;

    const corridorKey = `${q.sendCurrency}_${q.receiveCurrency}`;
    if (!quotesByCorridor[corridorKey]) quotesByCorridor[corridorKey] = [];
    quotesByCorridor[corridorKey].push(q);

    const amountKey = `${corridorKey}_${q.sendAmount}`;
    if (!quotesByCorridorAmount[amountKey]) quotesByCorridorAmount[amountKey] = [];
    quotesByCorridorAmount[amountKey].push(q);
  }
}

const ALL_SOURCE_ROWS: unknown[][] = [
  ofxQuotes, instaremQuotes, xoomQuotes, taptapsendQuotes, wiseDirectQuotes,
  aceQuotes, riaQuotes, remitlyQuotes, pandaremitQuotes, skyremitQuotes,
  lemfiQuotes, unplexQuotes, wiseComparisonQuotes, monitoQuotes, exiapQuotes,
  remitroutesQuotes, gulfQuotes, westernUnionQuotes, nalaRates,
] as unknown[][];
const STALE_AFTER_MS = 72 * 3600_000;
let freshestCollectedMs = 0;
for (const rows of ALL_SOURCE_ROWS) {
  for (const raw of rows) {
    const t = Date.parse(String((raw as Record<string, unknown>).dateCollected ?? ""));
    if (t > freshestCollectedMs) freshestCollectedMs = t;
  }
}
// A row stamped in the future (clock skew, a malformed date) must not become
// the reference and mark every real row stale.
freshestCollectedMs = Math.min(freshestCollectedMs, Date.now());

/**
 * True when a row collected at `iso` is past the 72h stale gate, measured as
 * addQuotes() measures it. For data kept beside the ranked rows (cash-pickup
 * prices, src/lib/cash-pickup.ts), so a scraper that stops cannot leave its
 * figures on a page after its ranked rows have been quarantined.
 */
export function collectedTooOld(iso: string | undefined): boolean {
  const t = Date.parse(iso ?? "");
  return !Number.isFinite(t) || freshestCollectedMs - t > STALE_AFTER_MS;
}

// Load sources in priority order (lower priority number = preferred).
// Four tiers, most-trusted first — a quote from a better tier wins the dedup for
// the same provider+corridor+amount unless the other is >24h fresher (outranks()):
//
//   1. Direct  — first-party scrapes (the provider's own API / calculator)
//   2. Wise    — Wise Comparison API (Wise's own REST aggregator)
//   3. Monito  — Monito comparison aggregator (39 providers)
//   4. Rest    — everything else (Exiap etc.), gap-fill only
//
// TIER 1: Direct provider scrapes (first-party, most accurate)
addQuotes(ofxQuotes as unknown[], 1, "ofx-api");
addQuotes(instaremQuotes as unknown[], 1, "instarem-api");
addQuotes(xoomQuotes as unknown[], 1, "xoom-browser");
addQuotes(taptapsendQuotes as unknown[], 1, "taptapsend-api");
addQuotes(wiseDirectQuotes as unknown[], 1, "wise-direct-api");
addQuotes(aceQuotes as unknown[], 1, "ace-direct");
addQuotes(riaQuotes as unknown[], 1, "ria-browser");
addQuotes(remitlyQuotes as unknown[], 1, "remitly-browser");
// Gulf senders (SA, AE, KW, BH): Western Union's price catalog, e& money and
// Al Ansari Exchange — first-party prices from each operator's own site.
// See scripts/scrape-gulf.ts.
addQuotes(gulfQuotes as unknown[], 1, "gulf-direct");
// US and Canadian senders: Western Union's own price catalog, bank deposit paid
// from a bank account (the price the feeds showed for it). Cash pickup is in
// western-union-cash-pickup.json, a labelled extra price that is never ranked
// (src/lib/cash-pickup.ts). See scripts/scrape-western-union.ts.
addQuotes(westernUnionQuotes as unknown[], 1, "wu-catalog");
addQuotes(pandaremitQuotes as unknown[], 1, "pandaremit-api");
addQuotes(skyremitQuotes as unknown[], 1, "skyremit-api");
addQuotes(lemfiQuotes as unknown[], 1, "lemfi-api");
addQuotes(unplexQuotes as unknown[], 1, "unplex-api");

// TIER 2: Wise Comparison API (8-18 competitors per corridor, pure REST API)
addQuotes(wiseComparisonQuotes as unknown[], 2, "wise-comparison-api");

// TIER 3: Monito comparison aggregator (covers 39 providers)
addQuotes(monitoQuotes as unknown[], 3, "monito-comparison");

// TIER 4: Everything else — gap-fill only.
// Exiap / TheCurrencyShop (JSON-LD, US+UK+AU corridors). Demoted below
// Wise/Monito after its "fee" was found to report XE (and other fee-free
// providers) with flat fees that were multiples of a base number (30.18 /
// 60.36 / 90.54 USD). Cause found 2026-09-27: the JSON-LD figure is the TOTAL
// cost against the page's mid-market rate (fee + margin), not a fee, so the
// margin was being charged twice. scrape-exiap.ts now splits the real fee out
// using the page's own midMarketRate (XE 0.00, Wise unchanged). Still a
// third-party aggregator, so it stays gap-fill: used only where no better tier
// covers the provider+corridor.
addQuotes(exiapQuotes as unknown[], 4, "exiap");

// TIER 5: RemitRoutes bridge — traditional rows only (crypto rails are consumed
// separately by crypto-rails.ts). Lowest priority so it never displaces a
// first-party / Wise / Monito quote for a provider we already cover; it only
// adds providers (mostly retail banks) on corridors we'd otherwise show thin.
addQuotes(remitroutesQuotes as unknown[], 5, "remitroutes-bridge");

// RATE-ONLY: NALA's public rate feed — NALA's own rates plus its readings of
// competitors' sites — carries no fee (scripts/scrape-nala.ts). Every row is
// feePublished:false, so addQuotes keeps it in unrankedByCorridor ("rate-only")
// and it never enters a ranking; generateQuotes lists it only for a provider
// with no priced quote on the route. The tier only orders it among unranked rows.
addQuotes(nalaRates as unknown[], 6, "nala-api");

// --- Deduplicate: for the same provider+corridor+amount, keep highest priority ---
// A better tier wins UNLESS the other row is more than a day fresher. Tier order
// encodes how much we trust a source's parsing, not how current it is, and a
// first-party scraper that has quietly stopped (the Aug 2026 41-day freeze, the
// Sep 2026 Remitly/RemitRoutes timeouts) must not keep outranking the same
// provider's live quote from an aggregator. A day's margin keeps daily browser
// scrapes (Ria, Xoom) from flapping against 6-hourly API tiers.
const FRESHER_WINS_MS = 24 * 3600_000;

function outranks(q: NormalizedQuote, existing: NormalizedQuote): boolean {
  const qt = q.dateCollected ? Date.parse(q.dateCollected) : NaN;
  const et = existing.dateCollected ? Date.parse(existing.dateCollected) : NaN;
  if (Number.isFinite(qt) && Number.isFinite(et) && Math.abs(qt - et) > FRESHER_WINS_MS) {
    return qt > et;
  }
  if (q.sourcePriority !== existing.sourcePriority) {
    return q.sourcePriority < existing.sourcePriority;
  }
  // Same tier: prefer the row whose own fee/rate/receive figures reconcile.
  return isSelfConsistent(q) && !isSelfConsistent(existing);
}

function deduplicateQuotes(quotes: NormalizedQuote[]): NormalizedQuote[] {
  const best = new Map<string, NormalizedQuote>();
  for (const q of quotes) {
    const key = `${q.providerSlug}_${q.sendAmount}`;
    const existing = best.get(key);
    if (!existing || outranks(q, existing)) best.set(key, q);
  }
  return Array.from(best.values());
}

// The gap-fill feed only fills gaps: drop its rows for any provider a better
// tier covers on the same corridor, at any amount (see dropCoveredGapFill).
// Coverage is decided per corridor, before either index is deduplicated, so the
// corridor and corridor+amount indices drop exactly the same rows.
for (const key of Object.keys(quotesByCorridor)) {
  const covered = providersCoveredAboveGapFill(quotesByCorridor[key]);
  const before = quotesByCorridor[key].length;
  quotesByCorridor[key] = dropCoveredGapFill(quotesByCorridor[key], covered);
  const dropped = before - quotesByCorridor[key].length;
  if (dropped) quarantineCounts["gap-fill-covered"] = (quarantineCounts["gap-fill-covered"] ?? 0) + dropped;
  for (const amountKey of Object.keys(quotesByCorridorAmount)) {
    if (amountKey.startsWith(`${key}_`)) quotesByCorridorAmount[amountKey] = dropCoveredGapFill(quotesByCorridorAmount[amountKey], covered);
  }
}

// Deduplicate corridor-level index. dropRateOutliers runs FIRST so that a lone
// source contradicting two that agree is discarded before the priority rule gets
// a chance to prefer it for being "direct" — that ordering is the whole point.
for (const key of Object.keys(quotesByCorridor)) {
  quotesByCorridor[key] = deduplicateQuotes(dropRateOutliers(quotesByCorridor[key]));
}

// Deduplicate corridor+amount index
for (const key of Object.keys(quotesByCorridorAmount)) {
  quotesByCorridorAmount[key] = deduplicateQuotes(dropRateOutliers(quotesByCorridorAmount[key]));
}

// --- Available scraped amounts (for nearest-match lookup) ---
const allAmounts = new Set<number>();
const amountsByCorridor: Record<string, number[]> = {};
for (const quotes of Object.values(quotesByCorridor)) {
  for (const q of quotes) {
    allAmounts.add(q.sendAmount);
    const k = `${q.sendCurrency}_${q.receiveCurrency}`;
    if (!amountsByCorridor[k]) amountsByCorridor[k] = [];
    if (!amountsByCorridor[k].includes(q.sendAmount)) {
      amountsByCorridor[k].push(q.sendAmount);
    }
  }
}
for (const k of Object.keys(amountsByCorridor)) {
  amountsByCorridor[k].sort((a, b) => a - b);
}
export const SCRAPED_AMOUNTS = [...allAmounts].sort((a, b) => a - b);

// Picks the closest scraped amount. When `corridorKey` is provided, the
// search is restricted to amounts that actually exist for that corridor —
// otherwise sparse corridors snap to a global amount with zero quotes
// (e.g. USD→EUR @ $500 used to surface only 1 provider).
export function findNearestAmount(target: number, corridorKey?: string): number {
  const pool = corridorKey
    ? amountsByCorridor[corridorKey]
    : SCRAPED_AMOUNTS;
  if (!pool || pool.length === 0) return 1000;
  let closest = pool[0];
  let minDiff = Math.abs(target - closest);
  for (const amt of pool) {
    const diff = Math.abs(target - amt);
    if (diff < minDiff) {
      minDiff = diff;
      closest = amt;
    }
  }
  return closest;
}

