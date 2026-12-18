"use client";

import { useSyncExternalStore } from "react";
import { routeSponsorship } from "@/data/sponsorships";

const subscribeNever = () => () => {};

/**
 * "Sponsored" beside a provider's name in a comparison row, while that
 * provider's sponsorship covers the route (src/data/sponsorships.ts). The row
 * keeps its rank, payout and Send button: the tag marks it, it never moves it.
 *
 * Rendered after mount, like SponsorCard: a static page built the day before a
 * term starts or ends would otherwise disagree with the browser's day and
 * fail hydration.
 */
export default function SponsoredTag({ provider, from, to, className = "conversion-sponsored conversion-sponsored--row" }: {
  provider: string;
  from: string;
  to: string;
  className?: string;
}) {
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  if (!mounted || routeSponsorship(from, to)?.provider !== provider) return null;
  return <span className={className}>Sponsored</span>;
}
