/**
 * Cash-pickup prices: what a recipient collects in cash at an agent, for the
 * same total outlay as the ranked bank-deposit row.
 *
 * Western Union only, from its own price catalog (scripts/scrape-western-union.ts,
 * from 2026-12-18), for US and Canadian senders. A labelled extra price, never a
 * row in a ranking: a cash payout and a bank deposit are different products, so
 * comparing one provider's cash price with everyone else's bank deposits would
 * rank unlike things. The file is not named *-quotes.json, so history and
 * leaders never read it either.
 *
 * Priced the way generateQuotes() prices the ranked row beside it: the cash
 * rate's markup against the collection-time mid-market rate, applied to the
 * same base rate (the live rate on /send-money, the build's rate elsewhere), so
 * the gap between the two lines is the product's, not the market's movement.
 *
 * Shown only at an amount the catalog priced: Western Union's cash fees are
 * tiered (US→INR $2.99 at $100, $4.99 at $500, $5.99 at $1,000), so a fee
 * interpolated between two amounts would be one it never charges. Only while as
 * fresh as the ranked rows (collectedTooOld), never for a hidden provider.
 */
import cashRows from "@/data/scraped/western-union-cash-pickup.json";
import { getExchangeRate, HIDDEN_PROVIDER_SLUGS } from "@/data/providers";
import { collectedTooOld, getMidMarketRate } from "@/lib/unified-quotes";
import type { CashPrice, CashPickupPrices } from "@/lib/cash-pickup-line";

export { cashPickupLine } from "@/lib/cash-pickup-line";
export type { CashPrice, CashPickupPrices } from "@/lib/cash-pickup-line";

export interface CashPickup extends CashPickupPrices {
  providerSlug: string;
  sendCurrency: string;
  receiveCurrency: string;
  receiveCountry: string;
  sendAmount: number;
  dateCollected: string;
}

const ROWS = cashRows as unknown as CashPickup[];

/** Restate one catalog price at `baseRate`, as quotes-engine priceProvider() does. */
function restate(p: CashPrice | null, amount: number, from: string, to: string, baseRate: number): CashPrice | null {
  if (!p) return null;
  const mid = getMidMarketRate(from, to);
  const markupPct = mid > 0 ? Math.round(((mid - p.exchangeRate) / mid) * 10000) / 100 : 0;
  const rate = baseRate * (1 - markupPct / 100);
  return {
    ...p,
    exchangeRate: Math.round(rate * 10000) / 10000,
    receiveAmount: Math.round(Math.max(0, amount - p.fee) * rate * 100) / 100,
  };
}

/**
 * The cash-pickup prices for one provider, route and amount, or null.
 * `liveRates` is generateQuotes()'s: USD-based mid-market rates for the pair.
 */
export function cashPickupFor(
  slug: string,
  from: string,
  to: string,
  amount: number,
  liveRates?: Record<string, number>,
): CashPickup | null {
  if (HIDDEN_PROVIDER_SLUGS.has(slug)) return null;
  const row = ROWS.find(
    (r) => r.providerSlug === slug && r.sendCurrency === from && r.receiveCurrency === to && r.sendAmount === amount,
  );
  if (!row || (!row.bank && !row.card) || collectedTooOld(row.dateCollected)) return null;
  const baseRate = liveRates ? (liveRates[to] || 1) / (liveRates[from] || 1) : getExchangeRate(from, to);
  const bank = restate(row.bank, amount, from, to, baseRate);
  const card = restate(row.card, amount, from, to, baseRate);
  return { ...row, bank, card };
}
