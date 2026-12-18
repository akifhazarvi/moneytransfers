/**
 * Builds src/data/research/first-transfer-offers.json — the dataset behind
 * /guides/are-money-transfer-promotions-worth-it.
 *
 * THE QUESTION: what is a money transfer provider's new-customer offer worth,
 * and does chasing it leave you with the provider that pays the most from the
 * second transfer on?
 *
 * SOURCE: the Monito comparison rows in the quote archive
 * (history/quotes-*.json.gz, source "monito-comparison"). It is the only feed
 * we archive that carries a provider's new-customer offer next to its standard
 * price, from the same page at the same moment: scrape-monito.ts stores
 * `promos[0].receivedAmount` of the bank-to-bank quote as promoReceiveAmount.
 * Monito flags every such promo `newCustomersOnly`; on the USD→INR page
 * inspected 2026-12-07, Remitly's, Ria's, Western Union's and MoneyGram's were
 * first-transfer offers ("d-only-1st-transfer", "...-1st") and CurrencyFair's
 * was zero fees on its first transfers. The other feeds carry a first-time
 * rate for Ria and Xoom only (firstTimeRate), which this uses as a check.
 *
 * UNITS: Monito prices 100 and 1,000 units of the SENDING currency, so 1,000
 * yen is about $7 and 1,000 rials about $2,600. Every quote is placed by its
 * US-dollar value on its day (history/midmarket-daily.json): "about $100" is
 * $50–$200, "about $1,000" is $500–$1,500; anything else is left out.
 *
 * WHAT COUNTS AS AN OFFER: a promo whose payout is above the standard payout.
 * Monito lists some promos that pay exactly the standard amount (transfer
 * credits, coupons, an offer that does not apply at that amount); those carry
 * no value on that quote and are counted as no offer. No promo in the archive
 * pays less than the standard price.
 *
 * Usage: npx tsx scripts/build-first-transfer-offers.ts   (run by hand)
 */
import fs from "fs";
import path from "path";
import { listSnapshotFiles, readSnapshot } from "./lib/history-snapshots";
import { PARALLEL_RATE_CURRENCIES } from "../src/lib/quote-integrity";
import { HIDDEN_PROVIDER_SLUGS, providers as siteProviders } from "../src/data/providers";
// Instarem suspended every service on 2026-12-03; Monito kept listing it.
import { SUSPENDED_PROVIDERS, quotedWhileSuspended } from "../src/data/suspended-providers";

const HISTORY_DIR = "src/data/scraped/history";
const MIDMARKET = path.join(HISTORY_DIR, "midmarket-daily.json");
const OUT = "src/data/research/first-transfer-offers.json";
const SOURCE = "monito-comparison";

const BUCKETS = [
  { key: "small", label: "about $100", minUsd: 50, maxUsd: 200 },
  { key: "large", label: "about $1,000", minUsd: 500, maxUsd: 1500 },
] as const;
type BucketKey = (typeof BUCKETS)[number]["key"];

/** A comparison is a route, an amount and a day with this many providers quoting. */
const MIN_PROVIDERS = 3;
/** A provider needs this many quotes in a bucket for its own row. */
const MIN_PROVIDER_QUOTES = 200;
/** A route needs this many offers in a bucket for its own row. */
const MIN_ROUTE_OFFERS = 100;
/** The window starts after the last gap longer than this between collection days. */
const MAX_GAP_DAYS = 7;
/** Rows outside these cost bounds are quarantined as bad upstream data, not dropped silently. */
const MIN_COST_PCT = -15;
const MAX_COST_PCT = 30;
const MAX_OFFER_PCT = 25;
/** Transfers in a year of monthly sending, the "stay with it" scenario. */
const YEAR_OF_TRANSFERS = 12;

interface Row {
  providerSlug: string;
  provider: string;
  sendCurrency: string;
  receiveCurrency: string;
  sendAmount: number;
  receiveAmount: number;
  midMarketRate?: number;
  promoReceiveAmount?: number | null;
  firstTimeRate?: number | null;
  exchangeRate?: number;
  fee?: number;
  source?: string;
  dateCollected: string;
}

interface Obs {
  slug: string;
  name: string;
  route: string;
  from: string;
  to: string;
  amount: number;
  day: string;
  bucket: BucketKey;
  /** Recipient amount at the mid-market rate. */
  atMid: number;
  standard: number;
  /** First-transfer payout: the offer when it pays more, else the standard payout. */
  first: number;
  hasOffer: boolean;
  /** (first − standard) as % of the amount sent. */
  offerPct: number;
  /** Total cost vs mid-market, % of the amount sent. */
  costPct: number;
  firstCostPct: number;
  parallel: boolean;
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const quantile = (xs: number[], q: number): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
};
const r = (n: number | null, dp = 2): number | null => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10 ** dp) / 10 ** dp);
const share = (part: number, whole: number) => (whole ? r((part / whole) * 100, 1) : null);
const dayOf = (iso: string) => iso.slice(0, 10);
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 86_400_000;

// ── 1. Unique Monito collections, plus first-party first-time rates ────────
const files = listSnapshotFiles(HISTORY_DIR);
const monito = new Map<string, Row>();
const firstParty = new Map<string, Row>(); // provider|from|to|amount|day → last row with a firstTimeRate
for (const file of files) {
  const snap = readSnapshot<Row[] | { quotes: Row[] }>(HISTORY_DIR, file);
  const rows = Array.isArray(snap) ? snap : snap.quotes ?? [];
  for (const q of rows) {
    if (q.source === SOURCE) {
      monito.set([q.providerSlug, q.sendCurrency, q.receiveCurrency, q.sendAmount, q.dateCollected].join("|"), q);
    } else if (q.firstTimeRate && q.firstTimeRate > 0 && (q.providerSlug === "ria" || q.providerSlug === "xoom")) {
      const k = [q.providerSlug, q.sendCurrency, q.receiveCurrency, q.sendAmount, dayOf(q.dateCollected)].join("|");
      const prev = firstParty.get(k);
      if (!prev || prev.dateCollected < q.dateCollected) firstParty.set(k, q);
    }
  }
}

// Last collection of each provider × route × amount × day.
const lastOfDay = new Map<string, Row>();
for (const q of monito.values()) {
  const k = [q.providerSlug, q.sendCurrency, q.receiveCurrency, q.sendAmount, dayOf(q.dateCollected)].join("|");
  const prev = lastOfDay.get(k);
  if (!prev || prev.dateCollected < q.dateCollected) lastOfDay.set(k, q);
}

// ── 2. Window: the continuous run of collection days ───────────────────────
const allDays = [...new Set([...lastOfDay.values()].map((q) => dayOf(q.dateCollected)))].sort();
let windowFrom = allDays[0];
for (let i = 1; i < allDays.length; i++) {
  if (daysBetween(allDays[i - 1], allDays[i]) > MAX_GAP_DAYS) windowFrom = allDays[i];
}
const windowTo = allDays[allDays.length - 1];

// ── 3. Observations ────────────────────────────────────────────────────────
const midByDay = new Map(
  (JSON.parse(fs.readFileSync(MIDMARKET, "utf-8")) as { date: string; rates: Record<string, number> }[]).map((d) => [d.date, d.rates]),
);
const midDays = [...midByDay.keys()].sort();
function usdRates(day: string): Record<string, number> | undefined {
  if (midByDay.has(day)) return midByDay.get(day);
  const before = midDays.filter((d) => d <= day);
  return midByDay.get(before[before.length - 1] ?? midDays[0]);
}

const excluded = { outsideWindow: 0, hiddenProvider: 0, suspended: 0, noMid: 0, outsideBuckets: 0, quarantined: 0 };
const obs: Obs[] = [];
for (const q of lastOfDay.values()) {
  const day = dayOf(q.dateCollected);
  if (day < windowFrom) { excluded.outsideWindow++; continue; }
  if (quotedWhileSuspended(q.providerSlug, day)) { excluded.suspended++; continue; }
  // A suspended provider's days before its suspension are real quotes; other hidden providers are out.
  if (HIDDEN_PROVIDER_SLUGS.has(q.providerSlug) && !SUSPENDED_PROVIDERS.some((p) => p.slug === q.providerSlug)) { excluded.hiddenProvider++; continue; }
  if (!(q.midMarketRate && q.midMarketRate > 0 && q.receiveAmount > 0)) { excluded.noMid++; continue; }
  const rates = usdRates(day);
  const perUsd = q.sendCurrency === "USD" ? 1 : rates?.[q.sendCurrency];
  if (!perUsd) { excluded.noMid++; continue; }
  const usd = q.sendAmount / perUsd;
  const bucket = BUCKETS.find((b) => usd >= b.minUsd && usd <= b.maxUsd);
  if (!bucket) { excluded.outsideBuckets++; continue; }
  const atMid = q.sendAmount * q.midMarketRate;
  const promo = q.promoReceiveAmount ?? 0;
  const hasOffer = promo > q.receiveAmount;
  const first = hasOffer ? promo : q.receiveAmount;
  const costPct = ((atMid - q.receiveAmount) / atMid) * 100;
  const offerPct = ((first - q.receiveAmount) / atMid) * 100;
  if (costPct < MIN_COST_PCT || costPct > MAX_COST_PCT || offerPct > MAX_OFFER_PCT) { excluded.quarantined++; continue; }
  obs.push({
    slug: q.providerSlug,
    name: q.provider,
    route: `${q.sendCurrency}-${q.receiveCurrency}`,
    from: q.sendCurrency,
    to: q.receiveCurrency,
    amount: q.sendAmount,
    day,
    bucket: bucket.key,
    atMid,
    standard: q.receiveAmount,
    first,
    hasOffer,
    offerPct,
    costPct,
    firstCostPct: ((atMid - first) / atMid) * 100,
    parallel: PARALLEL_RATE_CURRENCIES.has(q.receiveCurrency),
  });
}

// ── 4. Comparisons: one route, one amount, one day ─────────────────────────
interface Comparison {
  bucket: BucketKey;
  route: string;
  day: string;
  rows: Obs[];
  best: Obs; // best standard payout
  bestFirst: Obs; // best first-transfer payout
}
const groups = new Map<string, Obs[]>();
for (const o of obs) {
  const k = `${o.bucket}|${o.route}|${o.amount}|${o.day}`;
  (groups.get(k) ?? groups.set(k, []).get(k)!).push(o);
}
const comparisons: Comparison[] = [];
for (const rows of groups.values()) {
  if (rows.length < MIN_PROVIDERS) continue;
  const best = rows.reduce((a, b) => (b.standard > a.standard ? b : a));
  const bestFirst = rows.reduce((a, b) => (b.first > a.first ? b : a));
  comparisons.push({ bucket: rows[0].bucket, route: rows[0].route, day: rows[0].day, rows, best, bestFirst });
}

function comparisonStats(list: Comparison[]) {
  const differ = list.filter((c) => c.bestFirst.slug !== c.best.slug);
  const headStart: number[] = [];
  const shortfall: number[] = [];
  const payback: number[] = [];
  const standardRankPct: number[] = [];
  const standardRank: number[] = [];
  let staysAhead = 0;
  for (const c of differ) {
    const F = c.bestFirst;
    const L = c.best;
    // Head start: what choosing F for transfer 1 pays over choosing L (whose
    // own offer, if it has one, counts — a new customer gets that too).
    const hs = ((F.first - L.first) / L.atMid) * 100;
    const sf = ((L.standard - F.standard) / L.atMid) * 100;
    headStart.push(hs);
    shortfall.push(sf);
    payback.push(sf > 0 ? hs / sf : Infinity);
    if (F.first + (YEAR_OF_TRANSFERS - 1) * F.standard > L.first + (YEAR_OF_TRANSFERS - 1) * L.standard) staysAhead++;
    const sorted = [...c.rows].sort((a, b) => b.standard - a.standard);
    const rank = sorted.findIndex((o) => o.slug === F.slug) + 1;
    standardRank.push(rank);
    standardRankPct.push(rank / sorted.length);
  }
  const extraOnFirst = list.map((c) => ((c.bestFirst.first - c.best.standard) / c.best.atMid) * 100);
  const within = (k: number) => share(payback.filter((p) => p <= k).length, payback.length);
  return {
    comparisons: list.length,
    providersPerComparison: r(median(list.map((c) => c.rows.length)), 0),
    offersPerComparison: r(median(list.map((c) => c.rows.filter((o) => o.hasOffer).length)), 0),
    bestFirstIsOfferPct: share(list.filter((c) => c.bestFirst.hasOffer).length, list.length),
    bestStandardHasNoOfferPct: share(list.filter((c) => !c.best.hasOffer).length, list.length),
    differentProviderPct: share(differ.length, list.length),
    medianExtraOnFirstPct: r(median(extraOnFirst)),
    whenDifferent: {
      medianHeadStartPct: r(median(headStart)),
      medianShortfallPerTransferPct: r(median(shortfall)),
      medianPaybackTransfers: r(median(payback.filter(Number.isFinite)), 1),
      paybackWithin1Pct: within(1),
      paybackWithin3Pct: within(3),
      paybackWithin11Pct: within(YEAR_OF_TRANSFERS - 1),
      neverPaysBackPct: share(payback.filter((p) => !Number.isFinite(p)).length, payback.length),
      aheadAfterYearPct: share(staysAhead, differ.length),
      medianStandardRank: r(median(standardRank), 0),
      medianStandardRankPct: r((median(standardRankPct) ?? 0) * 100, 0),
    },
  };
}

// ── 5. Headline per bucket ─────────────────────────────────────────────────
function bucketStats(key: BucketKey) {
  const all = obs.filter((o) => o.bucket === key);
  const offers = all.filter((o) => o.hasOffer);
  const offersMid = offers.filter((o) => !o.parallel);
  const values = offers.map((o) => o.offerPct);
  return {
    quotes: all.length,
    offers: offers.length,
    offerSharePct: share(offers.length, all.length),
    medianOfferPct: r(median(values)),
    p25OfferPct: r(quantile(values, 0.25)),
    p75OfferPct: r(quantile(values, 0.75)),
    offersAboveMidPct: share(offersMid.filter((o) => o.firstCostPct < 0).length, offersMid.length),
    medianStandardCostPct: r(median(offersMid.map((o) => o.costPct))),
    medianFirstCostPct: r(median(offersMid.map((o) => o.firstCostPct))),
    ...comparisonStats(comparisons.filter((c) => c.bucket === key)),
  };
}

// ── 6. Providers ───────────────────────────────────────────────────────────
const providerNames = JSON.parse(fs.readFileSync("src/data/provider-names.json", "utf-8")) as Record<string, string>;
/** Monito's slug → ours, where they differ. */
const SITE_SLUG: Record<string, string> = {
  taptapsend: "taptap-send",
  "xe-money-transfer": "xe",
  "revolut-money-transfer": "revolut",
  "chase-bank": "chase",
  "the-royal-bank-of-scotland": "rbs",
};
/** Monito lists Xe twice; this is the name Monito gives the second listing. */
const NAME_OVERRIDE: Record<string, string> = { "xe-money-transfer-fx": "XE Money Transfer FX", xoom: "Xoom", instarem: "Instarem" };
const siteSlug = (slug: string) => SITE_SLUG[slug] ?? slug;
const displayName = (slug: string, fallback: string) =>
  NAME_OVERRIDE[slug] ?? siteProviders.find((p) => p.slug === siteSlug(slug))?.name ?? providerNames[slug] ?? fallback;
function providerRows(key: BucketKey) {
  const list = comparisons.filter((c) => c.bucket === key);
  const bySlug = new Map<string, Obs[]>();
  for (const o of obs) if (o.bucket === key) (bySlug.get(o.slug) ?? bySlug.set(o.slug, []).get(o.slug)!).push(o);
  return [...bySlug.entries()]
    .filter(([, rows]) => rows.length >= MIN_PROVIDER_QUOTES)
    .map(([slug, rows]) => {
      const offers = rows.filter((o) => o.hasOffer);
      const offersMid = offers.filter((o) => !o.parallel);
      const inComparisons = list.filter((c) => c.rows.some((o) => o.slug === slug));
      return {
        slug: siteSlug(slug),
        name: displayName(slug, rows[0].name),
        quotes: rows.length,
        offerSharePct: share(offers.length, rows.length),
        medianOfferPct: r(median(offers.map((o) => o.offerPct))),
        offersAboveMidPct: offersMid.length ? share(offersMid.filter((o) => o.firstCostPct < 0).length, offersMid.length) : null,
        medianStandardCostPct: r(median(rows.filter((o) => !o.parallel).map((o) => o.costPct))),
        medianFirstCostPct: offersMid.length ? r(median(offersMid.map((o) => o.firstCostPct))) : null,
        bestFirstPct: share(inComparisons.filter((c) => c.bestFirst.slug === slug).length, inComparisons.length),
        bestStandardPct: share(inComparisons.filter((c) => c.best.slug === slug).length, inComparisons.length),
      };
    })
    .sort((a, b) => (b.offerSharePct ?? 0) - (a.offerSharePct ?? 0) || b.quotes - a.quotes);
}

// ── 7. Months ──────────────────────────────────────────────────────────────
const months = [...new Set(obs.map((o) => o.day.slice(0, 7)))].sort();
const byMonth = months.map((month) => {
  const rows = obs.filter((o) => o.day.startsWith(month));
  const days = new Set(rows.map((o) => o.day)).size;
  const out: Record<string, unknown> = { month, days, offerSharePct: share(rows.filter((o) => o.hasOffer).length, rows.length) };
  for (const b of BUCKETS) {
    const offers = rows.filter((o) => o.bucket === b.key && o.hasOffer);
    const comps = comparisons.filter((c) => c.bucket === b.key && c.day.startsWith(month));
    out[b.key] = {
      medianOfferPct: r(median(offers.map((o) => o.offerPct))),
      differentProviderPct: share(comps.filter((c) => c.bestFirst.slug !== c.best.slug).length, comps.length),
    };
  }
  return out;
});

// ── 8. Routes ──────────────────────────────────────────────────────────────
function routeRows(key: BucketKey) {
  const byRoute = new Map<string, Obs[]>();
  for (const o of obs) if (o.bucket === key) (byRoute.get(o.route) ?? byRoute.set(o.route, []).get(o.route)!).push(o);
  return [...byRoute.entries()]
    .map(([route, rows]) => {
      const offers = rows.filter((o) => o.hasOffer);
      const comps = comparisons.filter((c) => c.bucket === key && c.route === route);
      return {
        route,
        from: rows[0].from,
        to: rows[0].to,
        amount: rows[0].amount,
        offers: offers.length,
        offerSharePct: share(offers.length, rows.length),
        medianOfferPct: r(median(offers.map((o) => o.offerPct))),
        differentProviderPct: share(comps.filter((c) => c.bestFirst.slug !== c.best.slug).length, comps.length),
      };
    })
    .filter((x) => x.offers >= MIN_ROUTE_OFFERS)
    .sort((a, b) => (b.medianOfferPct ?? 0) - (a.medianOfferPct ?? 0));
}

// ── 9. A worked example: the latest USD→INR $1,000 comparison ──────────────
const exampleComparison = comparisons
  .filter((c) => c.bucket === "large" && c.route === "USD-INR" && c.rows.length >= 5)
  .sort((a, b) => b.day.localeCompare(a.day))[0];
const example = exampleComparison && {
  route: exampleComparison.route,
  amount: exampleComparison.rows[0].amount,
  day: exampleComparison.day,
  atMid: r(exampleComparison.rows[0].atMid, 0),
  rows: [...exampleComparison.rows]
    .sort((a, b) => b.standard - a.standard)
    .map((o) => ({ slug: siteSlug(o.slug), name: displayName(o.slug, o.name), standard: r(o.standard, 0), first: o.hasOffer ? r(o.first, 0) : null })),
};

// ── 10. Check against first-party first-time rates (Ria, Xoom) ─────────────
// Ria's own API returns its first-transfer rate (firstTimeRate); so does
// Xoom's calculator on some routes. Same provider, route, amount and day:
// does Monito show the same offer?
const firstPartyCheck: Record<string, { days: number; monitoShowedOffer: number; medianDifferencePct: number | null; within1PctShare: number | null }> = {};
for (const slug of ["ria", "xoom"]) {
  const diffs: number[] = [];
  let days = 0;
  for (const [k, fp] of firstParty) {
    const [s, from, to, amount, day] = k.split("|");
    if (s !== slug || day < windowFrom) continue;
    const m = lastOfDay.get([s, from, to, amount, day].join("|"));
    if (!m) continue;
    days++;
    if (!(m.promoReceiveAmount && m.promoReceiveAmount > m.receiveAmount)) continue;
    // Their offers carry no fee on the bank-to-bank quote, so the offer's rate
    // is its payout per unit sent.
    const monitoRate = m.promoReceiveAmount / Number(amount);
    diffs.push((Math.abs(monitoRate - fp.firstTimeRate!) / fp.firstTimeRate!) * 100);
  }
  firstPartyCheck[slug] = {
    days,
    monitoShowedOffer: diffs.length,
    medianDifferencePct: r(median(diffs), 3),
    within1PctShare: diffs.length ? share(diffs.filter((d) => d <= 1).length, diffs.length) : null,
  };
}

const result = {
  generatedAt: new Date().toISOString().slice(0, 10),
  source: "Monito comparison pages as archived by our quote collector (history/quotes-*.json.gz)",
  window: { from: windowFrom, to: windowTo, days: allDays.filter((d) => d >= windowFrom).length },
  buckets: BUCKETS,
  rules: { minProviders: MIN_PROVIDERS, minProviderQuotes: MIN_PROVIDER_QUOTES, minRouteOffers: MIN_ROUTE_OFFERS, yearOfTransfers: YEAR_OF_TRANSFERS },
  totals: {
    quotes: obs.length,
    comparisons: comparisons.length,
    providers: new Set(obs.map((o) => o.slug)).size,
    routes: new Set(obs.map((o) => o.route)).size,
    excluded,
  },
  headline: { small: bucketStats("small"), large: bucketStats("large") },
  providers: { small: providerRows("small"), large: providerRows("large") },
  byMonth,
  routes: { small: routeRows("small"), large: routeRows("large") },
  example,
  firstPartyCheck,
};

fs.writeFileSync(OUT, JSON.stringify(result, null, 2) + "\n");
console.log(`wrote ${OUT}`);
console.log(JSON.stringify({ window: result.window, totals: result.totals, headline: result.headline, firstPartyCheck: result.firstPartyCheck }, null, 2));
