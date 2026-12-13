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
 * Remove an entry the day the provider trades again, with its
 * `HIDDEN_PROVIDER_SLUGS` entry.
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

/** The suspended providers that rendered HTML names in its visible text. */
export function suspendedProvidersNamedIn(html: string): SuspendedProvider[] {
  const text = html.replace(/<[^>]+>/g, " ");
  return SUSPENDED_PROVIDERS.filter((p) => p.pattern.test(text));
}
