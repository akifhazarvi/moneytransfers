/**
 * Shared decision logic for the affiliate redirect routes (/go and /out). Both
 * routes call `decideRedirect` with the signals they've already computed, then
 * act on the returned outcome. Keeping this in one place guarantees /go and
 * /out behave identically.
 *
 * Owner decision, 2026-10-05: every provider except TapTap Send goes through a
 * review page (/go/<provider>/review) where TapTap is cross-sold beside the
 * visitor's pick, with the app install and WhatsApp channel. TapTap, the paid
 * partner, keeps the instant redirect. This reverses the 2026-09-03 removal of
 * the interstitial for humans; the trade, recorded so it can be judged on data:
 * a second click on the way to every other provider (`go_review_continue`
 * measures who takes it) in exchange for a TapTap offer on every outbound
 * click. A side effect: junk /go volume no longer forwards to Impact and
 * Partnerize, since a page that is never clicked forwards nothing.
 *
 * The three outcomes:
 *
 *   "redirect"       Forward to the provider now: a TapTap click from a
 *                    person (valid token, or tokenless and not a
 *                    self-identifying crawler), or any provider once the
 *                    review page's Continue comes back with ?continue=1.
 *
 *   "interstitial"   The review page, for every other provider's human hit,
 *                    on-site (valid token) or not.
 *
 *   "not_forwarded"  A self-identifying automated client without a valid
 *                    token. It gets the same review page — a mislabelled
 *                    human can still click Continue — but is not counted as a
 *                    genuine click.
 *
 * genuineClick is the token alone: "came from a real click on our own page".
 *
 * `?continue=1` (the review page's Continue) always forwards, so a person the
 * UA test wrongly flags is never trapped. Until 2026-12-17 it always forwarded
 * through the affiliate link, and crawlers that followed the Continue link's
 * href were forwarded to the partner's network: 14–43 a day for Western Union
 * alone, against 3 real ones, from Dec 12 to Dec 16. ReviewContinue now adds
 * `h=1` when a person presses the link (click, middle-click, keyboard, context
 * menu), and AiSourceInjector adds the click token `t` on pointerdown. A
 * Continue with neither still forwards, but to the provider's plain site
 * (`untracked`), so it is never counted as a click at Impact or Partnerize.
 *
 * A running sponsorship with `direct` (src/data/sponsorships.ts) is forwarded
 * the way TapTap is (owner, 2026-12-18: "make sure it's on every click or
 * redirect"): every hit but a self-declared crawler goes straight to the
 * sponsor's affiliate link, and so does every Continue, so each click on the
 * sponsor is counted in its network (Impact for Western Union). The click
 * token only told a fast tap from a crawler, and a tap faster than the token
 * fetch, most taps on a phone, used to land on the review page instead.
 *
 * Except a click the sponsor can never pay for (2026-12-18, day-1 readout):
 * Western Union pays per new customer in the US and Canada, and after its
 * first hours most of its Impact clicks were bare /go hits from Venezuela,
 * Uzbekistan, Pakistan and the like, some in same-second pairs with one UA,
 * while real US and Canadian clicks were near zero. A tokenless hit that
 * came neither from one of our pages (same-site Referer) nor from the
 * sponsor's `countries` gets the review page first, whose Continue still
 * goes through the sponsor's link. A visitor in its countries, an on-site
 * click, and a hit with no country header (local, or a header Vercel did not
 * set) forward as before. TapTap is untouched: it pays in far more countries.
 *
 * "On-site" is the click stamp (`click_id`, AiSourceInjector), not only a
 * same-site Referer: every Send button is rel="noreferrer", so its click sends
 * no Referer at all, and until 2026-12-18 a tap on a Western Union button by a
 * reader in the UK or Pakistan whose click token had not arrived (most phone
 * taps) was held on the review page like a bare hit from outside.
 */
import type { TokenStatus } from "@/lib/click-token";
import { activeSponsorship } from "@/data/sponsorships";
import providerNamesData from "@/data/provider-names.json";

const providerNames = providerNamesData as Record<string, string>;

/** Providers forwarded straight through, with no review page (incl. the legacy alias in affiliate.ts). */
export const DIRECT_PROVIDERS: ReadonlySet<string> = new Set(["taptap-send", "taptapsend"]);

/**
 * Human-readable provider name. Falls back to a Title-Cased version of the slug
 * when the slug isn't in the display-name map (unknown-but-valid slugs still
 * redirect, so they still need a name to show).
 */
export function providerDisplayName(slug: string): string {
  const known = providerNames[slug];
  if (known) return known;
  return slug
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export type RedirectOutcome = "redirect" | "interstitial" | "not_forwarded";

export function decideRedirect(input: {
  provider: string;
  tokenStatus: TokenStatus;
  isBot: boolean;
  /** `?continue=1`: the review page's Continue link. */
  continued?: boolean;
  /** `?h=1`: added by ReviewContinue only when a person presses Continue. */
  confirmed?: boolean;
  /** UTC day for sponsorship windows (YYYY-MM-DD); defaults to today. */
  day?: string;
  /** Visitor country (ISO 3166-1 alpha-2, Vercel's x-vercel-ip-country). */
  country?: string | null;
  /** The Referer is one of our own pages (`isOwnReferer`). */
  sameSite?: boolean;
  /** A first hit carrying our click stamp (`click_id`): a Send click on one of our pages. */
  onSiteClick?: boolean;
}): { outcome: RedirectOutcome; genuineClick: boolean; gated: boolean; untracked: boolean } {
  const genuineClick = input.tokenStatus === "valid";
  const sponsorship = activeSponsorship(input.provider, input.day);
  const directSponsor = !!sponsorship?.direct;

  if (input.continued) {
    // A running direct sponsor's Continue always goes through its network
    // link, unless a self-declared crawler followed it.
    const untracked = directSponsor ? input.isBot && !genuineClick && !input.confirmed : !genuineClick && !input.confirmed;
    return { outcome: "redirect", genuineClick, gated: false, untracked };
  }

  if (!DIRECT_PROVIDERS.has(input.provider) && !directSponsor) {
    return { outcome: input.isBot && !genuineClick ? "not_forwarded" : "interstitial", genuineClick, gated: true, untracked: false };
  }
  // TapTap and a running direct sponsor: a proven on-site click forwards immediately; so does a tokenless
  // hit that is not a self-identifying crawler (the people who arrive on a /go
  // URL that ChatGPT or Perplexity printed — a stateless GET cannot separate
  // them from scrapers running a real browser UA). genuineClick=false keeps the
  // two populations apart in reporting.
  if (genuineClick) return { outcome: "redirect", genuineClick: true, gated: false, untracked: false };
  if (input.isBot) return { outcome: "not_forwarded", genuineClick: false, gated: true, untracked: false };
  if (directSponsor && !DIRECT_PROVIDERS.has(input.provider) && !input.sameSite && !input.onSiteClick && input.country) {
    const inMarket = sponsorship!.countries.includes(input.country.toUpperCase());
    if (!inMarket) return { outcome: "interstitial", genuineClick: false, gated: true, untracked: false };
  }
  return { outcome: "redirect", genuineClick: false, gated: false, untracked: false };
}

/** A Referer from one of our own pages (www or apex). Anything unparseable is not. */
export function isOwnReferer(referer: string | null | undefined): boolean {
  if (!referer) return false;
  try {
    const host = new URL(referer).hostname.toLowerCase();
    return host === "sendmoneycompare.com" || host.endsWith(".sendmoneycompare.com");
  } catch {
    return false;
  }
}

/**
 * Where the review page lives for a hit: same query (from/to/amount/src and
 * the click_id/cid/ai_src/t attribution), so Continue can hand all of it back
 * to the route. `via=out` sends Continue back through /out. Built from the
 * provider rather than the request path so a locale-prefixed path cannot leak
 * into it.
 */
export function reviewPath(provider: string, requestUrl: string, via: "go" | "out"): string {
  const params = new URL(requestUrl).searchParams;
  params.delete("continue");
  params.delete("h");
  if (via === "out") params.set("via", "out");
  const qs = params.toString();
  return `/go/${provider}/review${qs ? `?${qs}` : ""}`;
}
