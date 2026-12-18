/**
 * Paid placements bought by a provider for a fixed term. Not a ranking input:
 * nothing here is read by quotes-engine.ts or rank-quotes.ts, and a sponsor's
 * rows stay where their payout puts them (CLAUDE.md rules 5–6). What a
 * sponsorship buys, on the routes it covers: a "Sponsored" strip under the
 * corridor hero, a "Sponsored" tag on its own row, its card beside the
 * comparison (/send-money, corridor pages, home), its card on its own pages,
 * and (with `direct`) clicks from our pages that skip the /go review page.
 *
 * It adds placements and never takes one from TapTap Send (owner, 2026-12-17:
 * "give as much highlight to both"). TapTap keeps every spotlight it had,
 * including on the sponsor's own pages and review page, and its own slot stays
 * above the sponsor's where both sit in one list. Why TapTap draws more clicks
 * (GA4 Sep 18–Dec 16, ex CN/SG: TapTap 110 provider_clicked, Western Union
 * 25): it tops many routes, so it owns the hero button and row 1; its /go goes
 * straight to TapTap; and it has a spotlight on ~20 surfaces. Western Union
 * had none, and its review page lost 16 of 27 readers before Continue.
 *
 * Western Union, Q1 2027 (owner, 2026-12-17): $1,000 a month for January to
 * March, paid as one $3,000 bonus through Western Union's Impact program
 * (media partner 8475418). Western Union named its priority routes as US →
 * India, Mexico, Guatemala and the Philippines; the owner chose the broader
 * test: every US route we hold a Western Union quote for, with the four
 * priority routes reported apart. Its Impact program pays on new customers in
 * the US and Canada only, which is why the card runs for USD senders.
 *
 * Dates are UTC calendar days, both inclusive. Static pages read them at build
 * time: data builds land at least once a UTC day, so a start or end date takes
 * effect with that day's first build. Routes and the /send-money client read
 * them per request.
 */
export interface Sponsorship {
  provider: string;
  name: string;
  /** First UTC day the placement runs (YYYY-MM-DD). */
  start: string;
  /** Last UTC day the placement runs (YYYY-MM-DD). */
  end: string;
  /** Sending currencies whose routes carry the card. */
  senders: readonly string[];
  /** Routes the sponsor asked to see reported on their own ("USD-INR"). */
  priorityRoutes: readonly string[];
  /** While active, a click from our own pages (valid click token) skips the review page. */
  direct: boolean;
  /** While active, the sponsor's own pages carry its card, above TapTap's spotlight (which stays). */
  ownPages: boolean;
}

export const SPONSORSHIPS: readonly Sponsorship[] = [
  {
    provider: "western-union",
    name: "Western Union",
    start: "2027-01-01",
    end: "2027-03-31",
    senders: ["USD"],
    priorityRoutes: ["USD-INR", "USD-MXN", "USD-GTQ", "USD-PHP"],
    direct: true,
    ownPages: true,
  },
];

/**
 * The date sponsorships are judged against. `NEXT_PUBLIC_SMC_SPONSOR_DATE`
 * (YYYY-MM-DD) overrides it for a local build, so a placement can be built and
 * screenshotted for the sponsor's approval before it starts; Next inlines it
 * into the client bundle too, so /send-money agrees with the static pages.
 * Never set it on Vercel.
 */
export function sponsorshipDay(now: Date = new Date()): string {
  const override = process.env.NEXT_PUBLIC_SMC_SPONSOR_DATE;
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
  return now.toISOString().slice(0, 10);
}

function isActive(s: Sponsorship, day: string): boolean {
  return s.start <= day && day <= s.end;
}

/** The provider's sponsorship when one is running on `day`. */
export function activeSponsorship(provider: string, day: string = sponsorshipDay()): Sponsorship | undefined {
  return SPONSORSHIPS.find((s) => s.provider === provider && isActive(s, day));
}

/** The sponsorship whose card belongs on a route on `day` (from → to). */
export function routeSponsorship(from: string | undefined, to: string | undefined, day: string = sponsorshipDay()): Sponsorship | undefined {
  if (!from || !to) return undefined;
  const f = from.toUpperCase();
  return SPONSORSHIPS.find((s) => isActive(s, day) && s.senders.includes(f) && f !== to.toUpperCase());
}

/** "priority" for a route the sponsor named, else "other": the card's placement label in analytics. */
export function routeTier(s: Sponsorship, from: string, to: string): "priority" | "other" {
  return s.priorityRoutes.includes(`${from}-${to}`.toUpperCase()) ? "priority" : "other";
}
