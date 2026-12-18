import { generateQuotes } from "@/lib/quotes-engine";
import { routeSponsorship, type Sponsorship } from "@/data/sponsorships";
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
 * the slot, when the sponsor has no priced row on the route or already tops it.
 *
 * `quotes` is the array the page's own table ranks, when it has one, so the
 * card reads off the same rows; otherwise the route is priced here. Server
 * only: it imports the quotes engine.
 */
export function routeSponsorPlacement(from: string, to: string, amount: number, quotes?: readonly TransferQuote[]): SponsorPlacement | undefined {
  const sponsorship = routeSponsorship(from, to);
  if (!sponsorship) return undefined;
  const rows = quotes ?? generateQuotes(amount, from, to);
  if (rows[0]?.providerSlug === sponsorship.provider) return undefined;
  const row = rows.find((q) => q.providerSlug === sponsorship.provider && !q.feeUnknown && !q.isIndicative);
  if (!row) return undefined;
  return {
    sponsorship,
    route: { from, to, amount: row.sendAmount },
    quote: { fromCurrency: from, toCurrency: to, sendAmount: row.sendAmount, receiveAmount: row.receiveAmount, exchangeRate: row.exchangeRate, fee: row.fee },
  };
}
