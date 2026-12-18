/**
 * Providers that stopped trading while our content still names them.
 *
 * Hiding a provider (`HIDDEN_PROVIDER_SLUGS`) takes it out of every list and
 * comparison, and `dropUnpricedClaims` removes any sentence built on one of its
 * tokens. Hand-written prose is not covered: on 2026-12-13, 24 guides still
 * named Instarem about 100 times ("Best Zero-Fee Option", "the strongest
 * low-cost alternative"), ten days after it suspended every service. A guide
 * whose rendered text names a provider listed here opens with a one-line note
 * saying so, which keeps the guides honest without rewriting each one.
 *
 * The note is deliberately short (rule 3): one sentence printed on two dozen
 * guides adds shared text to each of them.
 *
 * The same window takes the provider's rows out of history
 * (`quotedWhileSuspended`, read by aggregate-history.ts and the studies built
 * from snapshots): the Wise-comparison and RemitRoutes feeds kept quoting
 * Instarem after it stopped sending, so from 2026-12-03 its "quotes" were
 * prices nobody could pay, and corridor pages printed "Best payout day
 * INSTAREM (9 December 2026)". Owner approved removing them, 2026-12-18.
 *
 * The day the provider trades again, set `until` (the last day it was
 * suspended) and drop its `HIDDEN_PROVIDER_SLUGS` entry. Never delete the
 * entry: its window would return to history.
 */
export interface SuspendedProvider {
  slug: string;
  name: string;
  /** ISO date the service stopped. */
  since: string;
  /** Our report on it: a page that renders. */
  report: string;
  /** How the name is spelled in prose. */
  pattern: RegExp;
  /** Last suspended day (ISO), once it trades again; absent while suspended. */
  until?: string;
}

export const SUSPENDED_PROVIDERS: SuspendedProvider[] = [
  {
    slug: "instarem",
    name: "Instarem",
    since: "2026-12-03",
    report: "/news/instarem-suspended-taptap-send-outage-2026",
    pattern: /\binsta\s?rem\b/i,
  },
];

/** The providers still suspended that rendered HTML names in its visible text. */
export function suspendedProvidersNamedIn(html: string): SuspendedProvider[] {
  const text = html.replace(/<[^>]+>/g, " ");
  return SUSPENDED_PROVIDERS.filter((p) => !p.until && p.pattern.test(text));
}

/**
 * True for a row of `slug` collected while it was suspended: a feed's price
 * for a service that was not sending money. `collected` is an ISO date or
 * timestamp (a row's dateCollected, else its snapshot's day).
 */
export function quotedWhileSuspended(slug: string | undefined, collected: string | undefined): boolean {
  if (!slug || !collected) return false;
  const day = collected.slice(0, 10);
  return SUSPENDED_PROVIDERS.some((p) => p.slug === slug && p.since <= day && (!p.until || day <= p.until));
}
