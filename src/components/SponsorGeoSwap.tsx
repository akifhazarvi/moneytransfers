"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import SponsorCard from "@/components/SponsorCard";
import { cookieCountry } from "@/lib/consent";
import { cardSponsorship, runsEverywhere, sponsoredCountries } from "@/data/sponsorships";

const subscribeNever = () => () => {};

/**
 * A paid slot on a page that prices no route (hubs, the converter, other
 * providers' reviews and comparisons): TapTap's card, server-rendered, for
 * everyone; the running sponsor's card instead for visitors in its countries
 * (src/data/sponsorships.ts `countries`), or for every visitor when the
 * sponsorship lists "card" in `everywhere` (owner, 2026-12-18: "make the
 * route-less card and offer global too"). One sponsor per page either way.
 *
 * For those visitors CSS keeps TapTap's card invisible from the first frame
 * (html[data-geo], set by THEME_INLINE; for everyone, data-everywhere) while
 * holding its space, and the
 * sponsor's card takes that space after mount, so nothing flashes or jumps
 * by more than the two cards' small height difference.
 */
export default function SponsorGeoSwap({ surface, variant = "card", children }: {
  surface: string;
  variant?: "card" | "section";
  children: ReactNode;
}) {
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const sponsorship = mounted ? cardSponsorship(cookieCountry(document.cookie)) : undefined;
  if (sponsorship) {
    return <div className="sponsor-geo-swap is-swapped"><SponsorCard sponsorship={sponsorship} surface={surface} variant={variant} /></div>;
  }
  return <div className="sponsor-geo-swap" data-countries={sponsoredCountries() || undefined} data-everywhere={runsEverywhere("card") ? "" : undefined} suppressHydrationWarning>{children}</div>;
}
