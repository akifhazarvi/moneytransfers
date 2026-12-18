import { generateQuotes } from "@/lib/quotes-engine";
import { qualifyingSponsorRow, routeSponsorship, type Sponsorship } from "@/data/sponsorships";
import type { TransferQuote } from "@/data/providers";
import type { SponsorQuote } from "@/components/SponsorCard";

export interface SponsorPlacement {
  sponsorship: Sponsorship;
  route: { from: string; to: string; amount: number };
  quote: SponsorQuote;
}

/**
 * One sponsor per page (owner, 2026-12-17: "weird how do 2 sponsors same
 * time"). Where a page's paid slot is priced on a route a running
 * sponsorship covers (src/data/sponsorships.ts), the sponsor's card takes that
 * slot and TapTap's card steps aside on that page. Undefined, and TapTap keeps
 * the slot, when the sponsor has no priced row on the route, already tops it,
 * or pays more than MAX_SPONSOR_GAP_PCT below the top (qualifyingSponsorRow).
 *
 * `quotes` is the array the page's own table ranks, when it has one, so the
 * card reads off the same rows; otherwise the route is priced here. Server
 * only: it imports the quotes engine.
 */
export function routeSponsorPlacement(from: string, to: string, amount: number, quotes?: readonly TransferQuote[]): SponsorPlacement | undefined {
  const sponsorship = routeSponsorship(from, to);
  if (!sponsorship) return undefined;
  const row = qualifyingSponsorRow(quotes ?? generateQuotes(amount, from, to), sponsorship.provider);
  if (!row) return undefined;
  return {
    sponsorship,
    route: { from, to, amount: row.sendAmount },
    quote: { fromCurrency: from, toCurrency: to, sendAmount: row.sendAmount, receiveAmount: row.receiveAmount, exchangeRate: row.exchangeRate, fee: row.fee },
  };
}
