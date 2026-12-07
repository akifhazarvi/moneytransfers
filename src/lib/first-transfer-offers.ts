/**
 * Typed reader for src/data/research/first-transfer-offers.json — the
 * new-customer offer study behind /guides/are-money-transfer-promotions-worth-it.
 *
 * The JSON is built by hand with scripts/build-first-transfer-offers.ts from
 * the Monito rows in the quote archive. Every figure the page prints is read
 * from here, so the copy cannot drift from the data (rule 7).
 *
 * Server-side only: do not import this from a client component.
 */
import raw from "@/data/research/first-transfer-offers.json";

export interface ComparisonHeadline {
  quotes: number;
  offers: number;
  offerSharePct: number;
  medianOfferPct: number;
  p25OfferPct: number;
  p75OfferPct: number;
  offersAboveMidPct: number;
  medianStandardCostPct: number;
  medianFirstCostPct: number;
  comparisons: number;
  providersPerComparison: number;
  offersPerComparison: number;
  bestFirstIsOfferPct: number;
  bestStandardHasNoOfferPct: number;
  differentProviderPct: number;
  medianExtraOnFirstPct: number;
  whenDifferent: {
    medianHeadStartPct: number;
    medianShortfallPerTransferPct: number;
    medianPaybackTransfers: number;
    paybackWithin1Pct: number;
    paybackWithin3Pct: number;
    paybackWithin11Pct: number;
    neverPaysBackPct: number;
    aheadAfterYearPct: number;
    medianStandardRank: number;
    medianStandardRankPct: number;
  };
}

export interface ProviderRow {
  slug: string;
  name: string;
  quotes: number;
  offerSharePct: number;
  medianOfferPct: number | null;
  offersAboveMidPct: number | null;
  medianStandardCostPct: number | null;
  medianFirstCostPct: number | null;
  bestFirstPct: number;
  bestStandardPct: number;
}

export interface RouteRow {
  route: string;
  from: string;
  to: string;
  amount: number;
  offers: number;
  offerSharePct: number;
  medianOfferPct: number;
  differentProviderPct: number;
}

export interface MonthRow {
  month: string;
  days: number;
  offerSharePct: number;
  small: { medianOfferPct: number | null; differentProviderPct: number | null };
  large: { medianOfferPct: number | null; differentProviderPct: number | null };
}

export interface OfferStudy {
  generatedAt: string;
  window: { from: string; to: string; days: number };
  rules: { minProviders: number; minProviderQuotes: number; minRouteOffers: number; yearOfTransfers: number };
  totals: {
    quotes: number;
    comparisons: number;
    providers: number;
    routes: number;
    excluded: Record<string, number>;
  };
  headline: { small: ComparisonHeadline; large: ComparisonHeadline };
  providers: { small: ProviderRow[]; large: ProviderRow[] };
  byMonth: MonthRow[];
  routes: { small: RouteRow[]; large: RouteRow[] };
  example: {
    route: string;
    amount: number;
    day: string;
    atMid: number;
    rows: { slug: string; name: string; standard: number; first: number | null }[];
  };
  firstPartyCheck: Record<string, { days: number; monitoShowedOffer: number; medianDifferencePct: number | null; within1PctShare: number | null }>;
}

export const offerStudy = raw as unknown as OfferStudy;

/** A month needs this many collection days to stand as a row of the trend. */
export const MIN_MONTH_DAYS = 25;

export function fullMonths(): MonthRow[] {
  return offerStudy.byMonth.filter((m) => m.days >= MIN_MONTH_DAYS);
}

/** "May 14, 2026", the format of the page's "Updated" line (longDay). */
export function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "June 2026" */
export function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "USD → MXN" */
export function routeLabel(route: string): string {
  return route.replace("-", " → ");
}

/** Recipient amounts in the receiving currency, whole units: "₹92,872". */
export function money(amount: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

/** 0.99 → "0.99%" */
export const pct = (n: number | null | undefined, dp = 2) => (n == null ? "–" : `${n.toFixed(dp)}%`);

/** A share already in percent, rounded to a whole number: 79.6 → "80%". */
export const sharePct = (n: number | null | undefined) => (n == null ? "–" : `${Math.round(n)}%`);

/** % of the amount sent → dollars on that amount: (0.99, 1000) → "$9.90". */
export function dollarsOn(pctOfAmount: number, amount: number): string {
  return `$${((pctOfAmount / 100) * amount).toFixed(2)}`;
}

/** 1 → "1st", 6 → "6th" */
export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

/** Providers that showed a new-customer offer on at least this share of their quotes. */
export const OFFER_PROVIDER_MIN_SHARE = 10;
/** A no-offer provider needs this many quotes for its line. */
export const NO_OFFER_MIN_QUOTES = 1000;

/** Providers with an offer, ordered by how often they made the highest first-transfer payout. */
export function offerProviders(): { large: ProviderRow; small?: ProviderRow }[] {
  return offerStudy.providers.large
    .filter((p) => p.offerSharePct >= OFFER_PROVIDER_MIN_SHARE)
    .map((large) => ({ large, small: offerStudy.providers.small.find((s) => s.slug === large.slug) }))
    .sort((a, b) => b.large.bestFirstPct - a.large.bestFirstPct);
}

/** Providers that never showed an offer, ordered by how often they paid the most at regular prices. */
export function noOfferProviders(limit = 6): ProviderRow[] {
  return offerStudy.providers.large
    .filter((p) => p.offerSharePct === 0 && p.quotes >= NO_OFFER_MIN_QUOTES)
    .sort((a, b) => b.bestStandardPct - a.bestStandardPct)
    .slice(0, limit);
}

/** The worked example, with the two providers the text compares. */
export function exampleBreakdown() {
  const ex = offerStudy.example;
  const [from, to] = ex.route.split("-");
  const firstOf = (r: (typeof ex.rows)[number]) => r.first ?? r.standard;
  const bestStandard = ex.rows[0];
  const bestFirst = ex.rows.reduce((a, b) => (firstOf(b) > firstOf(a) ? b : a));
  const headStart = firstOf(bestFirst) - firstOf(bestStandard);
  const shortfall = bestStandard.standard - bestFirst.standard;
  return {
    ...ex,
    from,
    to,
    bestStandard,
    bestFirst,
    bestFirstRank: ex.rows.indexOf(bestFirst) + 1,
    headStart,
    shortfall,
    payback: shortfall > 0 ? headStart / shortfall : null,
    offerCount: ex.rows.filter((r) => r.first != null).length,
    firstOf,
  };
}
