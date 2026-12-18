/**
 * Marks an element that prints a provider's quote as fee-free ("No transfer
 * fee", "Free", "No fee"), so the sponsor's site-wide placements can see
 * what the page shows. SponsorBar and SponsorVideo are mounted once in the
 * layout and never learn the page's route; without this they printed Western
 * Union's "$0 fee on your first online transfer" above a WU row that already
 * read "No transfer fee" (/send-money/usa-to-india, SEO audit 2026-12-18
 * SXO-04). An offer is never shown beside a quote that already shows no fee.
 *
 * The test is the one every renderer uses for its label: a published fee of 0.
 */
export const FEE_FREE_ATTR = "data-fee-free";

export function feeFreeMark(q: { providerSlug: string; fee: number; feeUnknown?: boolean }): { "data-fee-free"?: string } {
  return !q.feeUnknown && q.fee === 0 ? { [FEE_FREE_ATTR]: q.providerSlug } : {};
}
