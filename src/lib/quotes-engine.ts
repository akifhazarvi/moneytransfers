/**
 * Quote engine — server-only.
 *
 * Houses generateQuotes() and the exchange-rate helpers. This module statically
 * imports the full scraped quote dataset via @/lib/unified-quotes (taptapsend
 * alone is ~4 MB), so it must NEVER be imported by a client component. Client
 * code reaches quotes through /api/quotes (see src/lib/fetch-quotes.ts); server
 * components and API routes import generateQuotes from here directly.
 *
 * The static provider data (the `providers` array, getProviderName, etc.) lives
 * in @/data/providers, which is client-safe — it no longer pulls in this engine
 * or the dataset.
 */
import { providers, getExchangeRate, HIDDEN_PROVIDER_SLUGS, type Provider, type TransferQuote } from "@/data/providers";
import { SPEED_NOT_PUBLISHED } from "@/lib/delivery-labels";
import { rankQuotes } from "@/lib/rank-quotes";
import { unrankedLabel } from "@/lib/unranked-quotes";
import {
  quotesByCorridor,
  quotesByCorridorAmount,
  unrankedByCorridor,
  findNearestAmount,
  trustpilotIndex,
  type NormalizedQuote,
  type UnrankedReason,
} from "@/lib/unified-quotes";
import { buildPricePoints, estimatePricing, feeModelFor, type PricePoint } from "@/lib/fee-model";

// exchangeRates / getExchangeRate live in @/data/providers (client-safe, sourced
// from the small XE rates file). generateQuotes uses getExchangeRate for its
// base rate below; re-export it for the handful of server callers that imported
// it from the old providers location alongside generateQuotes.
export { getExchangeRate, exchangeRates } from "@/data/providers";

// Map Trustpilot labels to our 4-value system
function toRatingLabel(score: number): Provider["ratingLabel"] {
  if (score >= 4.3) return "Excellent";
  if (score >= 3.5) return "Good";
  if (score >= 2.5) return "Fair";
  return "Poor";
}

/**
 * Whether a provider's published headline limits allow this send amount.
 * Unknown provider (no static record) or no stated maximum => allowed.
 */
function withinTransferLimits(provider: Provider | undefined, amount: number): boolean {
  if (!provider) return true;
  if (provider.maxTransfer != null && amount > provider.maxTransfer) return false;
  if (provider.minTransfer != null && amount < provider.minTransfer) return false;
  return true;
}

/** One provider's row at the requested amount, priced from its own observed
 * fee/markup curve; null when there is no defensible number or the provider
 * would refuse the amount. */
function priceProvider(
  sq: NormalizedQuote,
  points: PricePoint[],
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  baseRate: number,
): TransferQuote | null {
  const provider = providers.find((p) => p.slug === sq.providerSlug);

  // Fees are NOT uniformly flat: ~45% of provider+corridor pairs are flat
  // (TapTap Send, LemFi, Paysend, Ria) but ~36% scale with the amount (Wise,
  // OFX, Western Union, Remitly, Instarem). Treating every fee as flat let a
  // fee scraped at $100 stand in at $50,000 and understated the cheapest-
  // looking providers by up to ~100x. estimatePricing derives both fee and
  // markup from the provider's own observed curve at THIS amount.
  const estimate = estimatePricing(points, amount, feeModelFor(sq.providerSlug));

  // No defensible number for this amount — drop the provider rather than
  // show a fabricated price. Better a shorter honest table than a wrong
  // "cheapest" badge.
  if (!estimate || estimate.confidence === "unsupported") return null;

  // Don't recommend a provider that would refuse the transfer. These limits
  // were previously only used in editorial copy, so the table happily
  // crowned TapTap Send (max $10k), Remitly ($10k) and WorldRemit ($10k) as
  // "cheapest" for a $50,000 send the user could never actually make.
  // Only filter on an explicit published limit — null means no stated cap,
  // and providers with no record at all (aggregator-only slugs) are left
  // alone since we have nothing to judge them by. Real limits also vary by
  // corridor and verification level, so this is a headline-limit guard, not
  // a precise eligibility check.
  if (!withinTransferLimits(provider, amount)) return null;

  const markupPct = estimate.markup / 100;
  const providerRate = baseRate * (1 - markupPct);
  const fee = estimate.fee;
  // Clamp so a flat fee larger than a tiny send can't yield a negative
  // payout — the recipient gets nothing, not a negative amount.
  const receiveAmount = Math.max(0, amount - fee) * providerRate;

  // Use Trustpilot rating if available, otherwise provider default or 3.5
  const tp = trustpilotIndex[sq.providerSlug];
  const rating = tp?.score ?? provider?.rating ?? 3.5;
  const ratingLabel = toRatingLabel(rating);

  return {
    dateCollected: estimate.dateCollected,
    providerSlug: sq.providerSlug,
    sendAmount: amount,
    sendCurrency: fromCurrency,
    receiveCurrency: toCurrency,
    exchangeRate: Math.round(providerRate * 10000) / 10000,
    fee: Math.round(fee * 100) / 100,
    receiveAmount: Math.round(receiveAmount * 100) / 100,
    // A source's published estimate, else the provider's own published line; never an invented one.
    transferSpeed: estimate.deliveryEstimate || sq.deliveryEstimate || provider?.transferSpeed || SPEED_NOT_PUBLISHED,
    rating,
    ratingIsTrustpilot: tp?.score != null,
    ratingLabel,
    ...(estimate.promoNote || sq.promoNote ? { promoNote: estimate.promoNote ?? sq.promoNote } : {}),
  };
}

export function generateQuotes(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  liveRates?: Record<string, number>,
  /**
   * rateOnly: also list rows that carry a rate but no fee (NALA's feed,
   * `feeUnknown`), unranked and labelled. Opt-in, so only the comparison lists
   * that print "Fee not published" for them (/send-money, the corridor page's
   * main list, the converter) show them: every count, "deep enough" test,
   * article, API and study keeps reading the same rows as before.
   */
  opts?: { rateOnly?: boolean },
): TransferQuote[] {
  const rateOnly = opts?.rateOnly === true;
  const corridorKey = `${fromCurrency}_${toCurrency}`;
  const corridorQuotes = quotesByCorridor[corridorKey];

  const baseRate = liveRates
    ? (liveRates[toCurrency] || 1) / (liveRates[fromCurrency] || 1)
    : getExchangeRate(fromCurrency, toCurrency);

  if (corridorQuotes && corridorQuotes.length > 0) {
    // Try exact amount match first, then nearest scraped amount
    const nearestAmount = findNearestAmount(amount, corridorKey);
    const amountKey = `${corridorKey}_${nearestAmount}`;
    const nearestQuotes = quotesByCorridorAmount[amountKey] || [];
    const isExactAmount = nearestAmount === amount;

    // Start from every provider that quotes this corridor at any amount,
    // then prefer the nearest-amount quote when one exists. Without this
    // fallback, sparse amount buckets (e.g. USD→EUR @ $500 has only 1
    // scraped quote) would collapse the result to a single provider.
    const providerQuoteMap = new Map<string, NormalizedQuote>();
    for (const sq of corridorQuotes) {
      const existing = providerQuoteMap.get(sq.providerSlug);
      if (!existing || sq.sourcePriority < existing.sourcePriority) {
        providerQuoteMap.set(sq.providerSlug, sq);
      }
    }
    // Prefer the nearest-amount quote, but never let a lower-quality source
    // (e.g. Exiap, tier 4) overwrite a better one already chosen above.
    // Without this guard an Exiap row scraped only at a far amount can clobber
    // a Monito/Wise quote and surface its unreliable flat fee (see XE fee bug).
    for (const sq of nearestQuotes) {
      const existing = providerQuoteMap.get(sq.providerSlug);
      if (!existing || sq.sourcePriority <= existing.sourcePriority) {
        providerQuoteMap.set(sq.providerSlug, sq);
      }
    }

    const quotes: TransferQuote[] = [];

    // Every price point we hold for this corridor, per provider — the basis for
    // pricing each provider AT the requested amount instead of reusing whatever
    // bucket happened to be nearest corridor-wide.
    const pricePoints = buildPricePoints(corridorQuotes);

    for (const sq of providerQuoteMap.values()) {
      const q = priceProvider(sq, pricePoints.get(sq.providerSlug) ?? [], amount, fromCurrency, toCurrency, baseRate);
      if (q) quotes.push(q);
    }

    // Indicative quotes always sit after real scraped quotes — they're
    // pinned at mid-market and would otherwise win on receiveAmount and
    // claim the "Best Deal" badge.
    const indicative = buildIndicativeQuotes(amount, fromCurrency, toCurrency, baseRate);
    const unranked = unrankedQuotes(amount, fromCurrency, toCurrency, baseRate, new Set(providerQuoteMap.keys()), rateOnly);
    return [...rankQuotes(listable(quotes)), ...listable(unranked), ...listable(indicative)];
  }

  // No scraped data for this corridor — still surface indicative-only quotes
  return listable([
    ...unrankedQuotes(amount, fromCurrency, toCurrency, baseRate, new Set(), rateOnly),
    ...buildIndicativeQuotes(amount, fromCurrency, toCurrency, baseRate),
  ]);
}

// Providers withheld from every comparison list. One gate here covers all of
// them, because every surface — the results table, the Provider filter (its
// options are derived from these quotes), the inline widget on guides, /iban,
// /swift-codes, /banks and the converter — reads its rows from generateQuotes.
//
// This is a LISTING decision, not a removal. The affiliate link, /go/<slug> and
// the /companies review page are deliberately untouched, so an inbound or
// AI-cited link still resolves rather than 404ing a URL that is in the sitemap.
function listable<T extends { providerSlug: string }>(quotes: T[]): T[] {
  return quotes.filter((q) => !HIDDEN_PROVIDER_SLUGS.has(q.providerSlug));
}

// Providers we surface as estimated/indicative — they don't expose a public
// rate feed, so we show the mid-market rate with no fee and route the user
// to their partner page for a real quote. Always rendered after scraped
// quotes so they never claim to be the cheapest.
//
// Each provider declares supported `from` and `to` currency sets. A corridor
// only gets an indicative quote when fromCurrency is in `from` AND
// toCurrency is in `to` — pulled directly from the partner's quote form
// dropdowns, so we never surface a corridor they don't actually serve.
const INDICATIVE_PROVIDERS: {
  slug: string;
  from: ReadonlySet<string>;
  to: ReadonlySet<string>;
}[] = [
  {
    slug: "regencyfx",
    // Source: regencyfx.com/partner/sendmoneycompare quote form (May 2026)
    from: new Set([
      "GBP", "EUR", "USD", "CAD", "AUD", "NZD", "JPY", "ZAR", "CHF",
      "BHD", "BWP", "BGN", "CNY", "HRK", "CZK", "DKK", "EGP", "GHS",
      "HKD", "HUF", "ILS", "JOD", "KES", "KWD", "LVL", "LTL", "MUR",
      "MXN", "MAD", "NOK", "OMR", "PLN", "QAR", "RON", "SAR", "SGD",
      "SEK", "THB", "TND", "TRY", "AED", "UGX",
    ]),
    to: new Set([
      "GBP", "EUR", "USD", "CAD", "AUD", "NZD", "JPY", "ZAR", "CHF",
      "BHD", "BWP", "BRL", "BGN", "XAF", "CNY", "HRK", "CZK", "DKK",
      "EGP", "GHS", "HKD", "HUF", "INR", "IDR", "ILS", "JOD", "KES",
      "KWD", "LVL", "LTL", "MYR", "MUR", "MXN", "MAD", "NOK", "OMR",
      "PKR", "PHP", "PLN", "QAR", "RON", "SAR", "SGD", "SEK", "THB",
      "TND", "TRY", "AED", "UGX", "XOF",
    ]),
  },
  {
    // Korea-outbound only. GME sends FROM South Korea (KRW) to its migrant-worker
    // corridors. `to` covers the receive currencies of the KRW corridors the site
    // runs plus GME's documented destinations (Nepal, Vietnam, Philippines,
    // Indonesia, India, Thailand, Sri Lanka, Pakistan, Bangladesh, China, Cambodia).
    // No public rate feed — surfaced as indicative until a quotes integration lands.
    slug: "gme-remit",
    from: new Set(["KRW"]),
    to: new Set([
      "NPR", "VND", "PHP", "IDR", "INR", "THB", "LKR", "PKR", "BDT", "CNY", "KHR", "USD",
    ]),
  },
];

// Currencies that broker desks treat as majors — tighter spreads, ~0.5%.
// Everything else (EM, exotics, GCC) gets ~0.8% to reflect wider desk pricing.
const INDICATIVE_MAJOR_CURRENCIES = new Set([
  "GBP", "EUR", "USD", "CAD", "AUD", "NZD", "JPY", "CHF",
]);

function indicativeMarkup(fromCurrency: string, toCurrency: string): number {
  const bothMajor =
    INDICATIVE_MAJOR_CURRENCIES.has(fromCurrency) &&
    INDICATIVE_MAJOR_CURRENCIES.has(toCurrency);
  return bothMajor ? 0.005 : 0.008;
}


/**
 * Rows the integrity guards keep out of the ranking (unrankedByCorridor:
 * above-market, implausible, stale), for providers with no valid row on the
 * corridor. Owner decision 2026-10-12: never hide a quote. They are shown as
 * collected, labelled, and never ranked: isIndicative is set as well, so every
 * "best", leader, badge and savings surface — all of which skip indicative
 * rows — leaves them out, the same as the broker estimates.
 */
// "rate-only" last: a provider shows its rate-only reading only when it has no
// other unranked row on the route.
const UNRANKED_CAUTION: UnrankedReason[] = ["implausible", "stale", "above-market", "rate-only"];

function unrankedQuotes(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  baseRate: number,
  priced: Set<string>,
  rateOnly = false,
): TransferQuote[] {
  const all = (unrankedByCorridor[`${fromCurrency}_${toCurrency}`] ?? []).filter(
    (r) => !priced.has(r.providerSlug) && (rateOnly || !r.feeUnknown),
  );
  // A rate with no fee (NALA's feed) fills a gap only: a provider that already
  // has an unranked row with a known fee keeps exactly that row and curve, and
  // the two kinds are never blended into one price curve.
  const feeKnown = new Set(all.filter((r) => !r.feeUnknown).map((r) => r.providerSlug));
  const rows = all.filter((r) => !r.feeUnknown || !feeKnown.has(r.providerSlug));
  if (rows.length === 0 || !baseRate || baseRate <= 0) return [];
  const out: TransferQuote[] = [];
  for (const [slug, points] of buildPricePoints(rows)) {
    const own = rows.filter((r) => r.providerSlug === slug);
    // The most cautious reason any of the provider's rows carries.
    const unranked = UNRANKED_CAUTION.find((reason) => own.some((r) => r.unranked === reason))!;
    const sq = own.find((r) => r.unranked === unranked)!;
    // Priced at this amount from its own curve, like every row; a curve too
    // broken to price (a fee above the amount) falls back to the row collected
    // at exactly this amount, as collected.
    const exact = own.find((r) => r.sendAmount === amount && r.unranked === unranked);
    const q =
      priceProvider(sq, points, amount, fromCurrency, toCurrency, baseRate) ??
      (exact
        ? {
            dateCollected: exact.dateCollected,
            providerSlug: slug,
            sendAmount: amount,
            sendCurrency: fromCurrency,
            receiveCurrency: toCurrency,
            exchangeRate: exact.exchangeRate,
            fee: exact.fee,
            receiveAmount: Math.max(0, exact.receiveAmount),
            transferSpeed: exact.deliveryEstimate || SPEED_NOT_PUBLISHED,
            rating: trustpilotIndex[slug]?.score ?? providers.find((p) => p.slug === slug)?.rating ?? 3.5,
            ratingIsTrustpilot: trustpilotIndex[slug]?.score != null,
            ratingLabel: toRatingLabel(trustpilotIndex[slug]?.score ?? providers.find((p) => p.slug === slug)?.rating ?? 3.5),
          }
        : null);
    if (!q) continue;
    const aboveMarketPct =
      unranked === "above-market" ? Math.round(((q.exchangeRate - baseRate) / baseRate) * 10000) / 100 : undefined;
    const labelled = { unranked, aboveMarketPct, dateCollected: q.dateCollected };
    out.push({
      ...q,
      isIndicative: true,
      unranked,
      ...(sq.feeUnknown ? { feeUnknown: true } : {}),
      ...(unranked === "above-market" ? { aboveMarket: true, aboveMarketPct } : {}),
      promoNote: unrankedLabel(labelled),
    });
  }
  return out.sort((a, b) => b.receiveAmount - a.receiveAmount);
}

function buildIndicativeQuotes(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
  baseRate: number,
): TransferQuote[] {
  if (!baseRate || baseRate <= 0) return [];
  const markup = indicativeMarkup(fromCurrency, toCurrency);
  const adjustedRate = baseRate * (1 - markup);
  return INDICATIVE_PROVIDERS.flatMap(({ slug, from, to }) => {
    if (!from.has(fromCurrency) || !to.has(toCurrency)) return [];
    const provider = providers.find((p) => p.slug === slug);
    if (!provider) return [];
    const tp = trustpilotIndex[slug];
    const rating = tp?.score ?? provider.rating ?? 4.0;
    return [{
      providerSlug: slug,
      sendAmount: amount,
      sendCurrency: fromCurrency,
      receiveCurrency: toCurrency,
      exchangeRate: Math.round(adjustedRate * 10000) / 10000,
      fee: 0,
      receiveAmount: Math.round(amount * adjustedRate * 100) / 100,
      transferSpeed: provider.transferSpeed,
      rating,
      ratingIsTrustpilot: tp?.score != null,
      ratingLabel: toRatingLabel(rating),
      isIndicative: true,
    }];
  });
}
