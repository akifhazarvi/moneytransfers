/**
 * What a crypto rail priced better than the mid-market rate may call itself —
 * CLIENT-SAFE (imports only unranked-quotes, itself import-free).
 *
 * A rail's all-in cost below zero used to print as "X% rebate" with a green
 * "Beats mid-market" badge on 19 corridor pages (2026-12-18): OKX P2P paying
 * 9% over mid for zloty, Luno 4% for shillings, Binance P2P 8% for rupees.
 * Nobody pays a rebate on a free-floating currency; the comparison calls the
 * same thing "Above market rate", and past 2% "Far above market rate, may be
 * a data error" (unranked-quotes.ts). The rail is still shown, as collected
 * (owner rule 2026-10-12: label, never hide); only its words change:
 *
 *   parallel market  NGN, ARS, GHS… (PARALLEL_RATE_CURRENCIES): the official
 *                    mid is not the traded rate, so beating it is real.
 *   taxed premium    India (premiumNote, cashout-countries.ts): a local price,
 *                    before tax.
 *   near mid         within 0.5%, quote-integrity's tolerance for timing.
 *   above market     beyond it, the comparison's own labels.
 */
import { FAR_ABOVE_MARKET_PCT } from "@/lib/unranked-quotes";

/** Within this many percent of mid, a rate is mid-market give or take timing (quote-integrity's BEATS_INTERBANK_PCT). */
const NEAR_MID_PCT = 0.5;

export interface AboveMidLabel {
  /** The cost cell, in place of "X% rebate". */
  label: string;
  /** A badge beside the rail's name, or none. */
  badge: string | null;
  /** gain: green, as a real gain over the official rate; neutral: plain; warn: a rate to doubt. */
  tone: "gain" | "neutral" | "warn";
}

/** The label for a rail whose all-in cost is below zero, or null when it is not. */
export function aboveMidLabel(
  feePercent: number,
  ctx: { parallelMarket: boolean; taxedPremium: boolean },
): AboveMidLabel | null {
  if (feePercent >= 0) return null;
  const above = Math.abs(feePercent);
  const pct = `${above.toFixed(2)}%`;
  if (ctx.parallelMarket) return { label: `${pct} above the official rate`, badge: "Beats official rate", tone: "gain" };
  if (ctx.taxedPremium) return { label: `${pct} above mid-market, before tax`, badge: null, tone: "neutral" };
  if (above <= NEAR_MID_PCT) return { label: `${pct} above mid-market`, badge: null, tone: "neutral" };
  if (above <= FAR_ABOVE_MARKET_PCT) return { label: `${pct} above mid-market`, badge: "Above market rate", tone: "warn" };
  return { label: `${pct} above mid-market, may be a data error`, badge: "Far above market rate", tone: "warn" };
}
