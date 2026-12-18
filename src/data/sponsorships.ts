/**
 * Paid placements bought by a provider for a fixed term. Not a ranking input:
 * nothing here is read by quotes-engine.ts or rank-quotes.ts, and a sponsor's
 * rows stay where their payout puts them (CLAUDE.md rules 5–6). What a
 * sponsorship buys, on the routes it covers: a "Sponsored" strip under the
 * corridor hero, a "Sponsored" tag on its own row, its card beside the
 * comparison (/send-money, corridor pages, home), its card on its own pages,
 * and (with `direct`) clicks from our pages that skip the /go review page.
 *
 * One sponsor per page (owner, 2026-12-17: "weird how do 2 sponsors same
 * time"; "all our traffic … towards WU … huge visibility"). Where a page's paid
 * slot is priced on a covered route (routeSponsorPlacement in
 * src/lib/sponsor-placement.ts), or the page is the sponsor's own, the
 * sponsor's card takes the slot and TapTap's Sponsored card is not shown on
 * that page. TapTap keeps what it earns there (its row, its rank, the hero's
 * "Top-ranked estimate" card when it leads) and keeps every paid slot on
 * routes and pages the sponsorship does not cover, including the review page
 * of any other provider: offered there on its measured payout, it is not
 * replaced by a sponsor that would usually pay the reader less. Why TapTap draws more clicks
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
 * the US and Canada only, which is why the card runs for USD senders. The
 * owner started it on 2026-12-18, two weeks ahead of the paid term (the bonus
 * was paid in December, and new customers earn $20 each from day one).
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
  /**
   * Visitor countries (the middleware's geo-country cookie) shown the sponsor
   * on pages that price no route, and the site-wide bar under the header:
   * where the sponsor pays us for a new customer.
   */
  countries: readonly string[];
  /** The sponsor's own colours for its cards, bar and row accent. */
  brand: { bg: string; fg: string; button: string; buttonText: string };
  /** While active, the bar under the header on every page, for `countries`. */
  bar: boolean;
  /** Routes the sponsor asked to see reported on their own ("USD-INR"). */
  priorityRoutes: readonly string[];
  /**
   * While active, every hit on its /go link but a self-declared crawler, and
   * every Continue, goes straight to its affiliate link (redirect-decision.ts):
   * each click is counted in its network.
   */
  direct: boolean;
  /**
   * The network's view pixel, `{ad}` standing for the creative id (the
   * creative a placement is counted under). Fired once
   * per placement per page view when half of it is on screen
   * (SponsorImpression), only where no consent banner is asked and analytics
   * is not switched off: the banner promises "nothing is used for ads".
   */
  impressionPixel?: string;
  /** The creative id the cards and the bar are counted under (the text link). */
  linkAd?: string;
  /**
   * A video creative, run by SponsorVideo at the end of every third content
   * page a visitor in `countries` views. Poster and video are served from our
   * own domain, resized (15 KB, 0.96 MB); the video loads only on play.
   */
  video?: { ad: string; src: string; poster: string; alt: string; headline: string };
  /**
   * The sponsor's own offer, printed as its claim (rule 5) with its conditions
   * and a link to the page that states them, only for transfers from
   * `senders` (route placements) or visitors in `countries` (route-less ones).
   * A placement that prints it is counted under `ad` at the network. Check the
   * page again before the date in `verified` is a month old.
   */
  offer?: {
    senders: readonly string[];
    countries: readonly string[];
    text: string;
    short: string;
    /**
     * The wording for a route-less placement shown to a reader outside
     * `countries` (with `everywhere` "offer"): it names who the offer is for
     * first, so a line cut short on a phone still says it.
     */
    elsewhere?: { text: string; short: string; audience: string };
    /** Who the offer is for, set only on the `elsewhere` wording: the phone bar prints it beside the Sponsored chip. */
    audience?: string;
    conditions: string;
    page: string;
    ad: string;
    verified: string;
  };
  /** While active, the sponsor's own review/compare/alternatives pages carry its card, in place of TapTap's. */
  ownPages: boolean;
  /**
   * While active, the featured unit (SponsorFeature): the sponsor's own quotes
   * on its `priorityRoutes` at this amount, each with its Send button, in the
   * home hero, at the top of the /companies hub and high on its own review
   * page, for every visitor in every country. The page's one sponsored unit:
   * those pages then carry no other sponsor card, TapTap's included.
   */
  featured?: { amount: number };
  /**
   * Placements shown to every visitor in every country, not only to those in
   * `countries`: the bar under the header, the video, the route-less card that
   * replaces TapTap's on hubs and other providers' pages (SponsorGeoSwap), and
   * the offer on route-less placements, where a reader outside
   * `offer.countries` gets its `elsewhere` wording, which names who it is for.
   */
  everywhere?: readonly ("bar" | "video" | "card" | "offer")[];
}

export const SPONSORSHIPS: readonly Sponsorship[] = [
  {
    provider: "western-union",
    name: "Western Union",
    start: "2026-12-18",
    end: "2027-03-31",
    // Owner 2026-12-18 ("more highlight everywhere"): Canada too. Western
    // Union's Impact terms pay $20 per new customer in the US and Canada.
    senders: ["USD", "CAD"],
    countries: ["US", "CA"],
    brand: { bg: "#FFDD00", fg: "#000000", button: "#000000", buttonText: "#FFDD00" },
    bar: true,
    priorityRoutes: ["USD-INR", "USD-MXN", "USD-GTQ", "USD-PHP"],
    direct: true,
    ownPages: true,
    // Owner 2026-12-18, Western Union's three deliverables: a featured home
    // placement in its branding with a direct call to action, an enhanced
    // profile in our company reviews, and exposure on its priority routes;
    // "all of these need to be global visible for all regions and countries".
    featured: { amount: 1000 },
    // Owner 2026-12-18, the evening it launched: "make the bar and video
    // global too". Its Impact program still pays only on new customers in the
    // US and Canada; elsewhere these placements are exposure, not commission.
    // Then: "make the route-less card and offer global too".
    everywhere: ["bar", "video", "card", "offer"],
    // Impact's snippet calls imp.pxf.io, which only redirects here, and
    // EasyPrivacy blocks pxf.io images (uBlock's default lists): the program's
    // own domain is not blocked. Its browser-sync hop (ojrq.net) is in
    // EasyList, for this pixel and every Impact click alike; nothing on our
    // side can or should route around that.
    impressionPixel: "https://westernunionfinancial.sjv.io/i/8475418/{ad}/51756",
    linkAd: "3869907",
    video: {
      ad: "4095564",
      // Ours, transcoded 540x960 (0.96 MB) from Impact's 25 MB file: EasyList
      // blocks impactradius-go.com, so the network's copy never plays behind
      // an ad blocker.
      src: "/sponsors/western-union-skip-the-extra-steps.mp4",
      poster: "/sponsors/western-union-skip-the-extra-steps.webp",
      alt: "Western Union video: Skip the extra steps.",
      headline: "Skip the extra steps.",
    },
    // Owner 2026-12-18: "add the $0 transfer fee offer". westernunion.com/us/en/home.html
    // that day: "Get a 0 USD transfer fee* on your first online transfer!", footnote
    // "Offer not available for Quick Collect, transfers within the United States,
    // credit cards and Google Play". Its Canadian pages showed no such offer
    // (ca/en/promotions.html 404s), so it runs for US senders only, as in promos.ts.
    // Impact text link 3957404: "Your first transfer fee* is on us".
    offer: {
      senders: ["USD"],
      countries: ["US"],
      text: "$0 transfer fee on your first online transfer",
      short: "$0 fee on your first transfer",
      // The phone bar prints `audience` beside its Sponsored chip and `short` under
      // it: "US senders: $0 fee on your first transfer" on one line was cut to
      // "US senders: $0 fee o…" on a 360px phone.
      elsewhere: { text: "US senders: $0 transfer fee on your first online transfer", short: "$0 fee on your first transfer", audience: "US senders" },
      conditions: "Western Union's offer, for online transfers from the US only. Not for Quick Collect, transfers within the US, credit cards or Google Play. Exchange rate margins still apply.",
      page: "/us/en/home.html",
      ad: "3957404",
      verified: "2026-12-18",
    },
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

/** The sponsorship running the featured unit on `day` (`featured`), for every visitor. */
export function featuredSponsorship(day: string = sponsorshipDay()): Sponsorship | undefined {
  return SPONSORSHIPS.find((s) => s.featured && isActive(s, day));
}

/** The sponsorship whose card belongs on a route on `day` (from → to). */
export function routeSponsorship(from: string | undefined, to: string | undefined, day: string = sponsorshipDay()): Sponsorship | undefined {
  if (!from || !to) return undefined;
  const f = from.toUpperCase();
  return SPONSORSHIPS.find((s) => isActive(s, day) && s.senders.includes(f) && f !== to.toUpperCase());
}

/**
 * The quality bar an ad must clear, whatever it pays (as a search engine's ad
 * quality threshold): a sponsor's card runs only where the sponsor pays the
 * recipient within this share of the top payout on the same list. Set
 * 2026-12-18 on measured gaps at USD 1,000: Western Union's four priority
 * routes sit 0.3–3.2% behind the top, and the six routes past 5% sit 6–15%
 * behind (Uganda, XOF, Ghana, Ethiopia, Chile, Haiti), where a "Send with"
 * card would steer readers to $64–$147 less per $1,000.
 */
export const MAX_SPONSOR_GAP_PCT = 5;

interface RankedRow { providerSlug: string; receiveAmount: number; isIndicative?: boolean; unranked?: unknown; feeUnknown?: boolean }

/**
 * The sponsor's row when its card may run beside this list: a priced, ranked
 * row, not the list's first (the card would repeat row 1), and within
 * MAX_SPONSOR_GAP_PCT of the list's highest ranked payout. `rows` is the
 * list the page shows, at one amount. Client-safe: no data imports.
 */
export function qualifyingSponsorRow<T extends RankedRow>(rows: readonly T[], provider: string): T | undefined {
  const ranked = rows.filter((r) => !r.isIndicative && !r.unranked);
  if (ranked.length === 0 || ranked[0].providerSlug === provider) return undefined;
  return sponsorRowWithinGap(ranked, provider);
}

/**
 * The sponsor's priced, ranked row when it pays within MAX_SPONSOR_GAP_PCT of
 * the list's highest ranked payout, first place included: the featured unit
 * shows the sponsor's quote on several routes, beside no list, so leading one
 * is no repeat. Client-safe.
 */
export function sponsorRowWithinGap<T extends RankedRow>(rows: readonly T[], provider: string): T | undefined {
  const ranked = rows.filter((r) => !r.isIndicative && !r.unranked);
  if (ranked.length === 0) return undefined;
  const row = ranked.find((r) => r.providerSlug === provider && !r.feeUnknown);
  const top = Math.max(...ranked.map((r) => r.receiveAmount));
  if (!row || !(top > 0)) return undefined;
  return (1 - row.receiveAmount / top) * 100 <= MAX_SPONSOR_GAP_PCT ? row : undefined;
}

/** The sponsorship whose bar runs for a visitor from `country` (any country, with `everywhere` "bar"). */
export function barSponsorship(country: string | null | undefined, day: string = sponsorshipDay()): Sponsorship | undefined {
  const c = country?.toUpperCase();
  return SPONSORSHIPS.find((s) => isActive(s, day) && s.bar && (s.everywhere?.includes("bar") || (!!c && s.countries.includes(c))));
}

/** The sponsorship whose video runs for a visitor from `country` (any country, with `everywhere` "video"). */
export function videoSponsorship(country: string | null | undefined, day: string = sponsorshipDay()): Sponsorship | undefined {
  const c = country?.toUpperCase();
  return SPONSORSHIPS.find((s) => isActive(s, day) && !!s.video && (s.everywhere?.includes("video") || (!!c && s.countries.includes(c))));
}

/** The sponsorship whose card takes a route-less paid slot (SponsorGeoSwap) for a visitor from `country` (any country, with `everywhere` "card"). */
export function cardSponsorship(country: string | null | undefined, day: string = sponsorshipDay()): Sponsorship | undefined {
  const c = country?.toUpperCase();
  return SPONSORSHIPS.find((s) => isActive(s, day) && (s.everywhere?.includes("card") || (!!c && s.countries.includes(c))));
}

/** True while a running sponsorship shows `placement` to every visitor: the layout holds the bar's space for everyone. */
export function runsEverywhere(placement: "bar" | "video" | "card", day: string = sponsorshipDay()): boolean {
  return SPONSORSHIPS.some((s) => isActive(s, day) && !!s.everywhere?.includes(placement) && (placement === "bar" ? s.bar : placement === "video" ? !!s.video : true));
}

/**
 * Countries some running sponsorship targets, as "US CA": rendered into
 * data-countries on the bar slot and geo-swap wrappers, so the CSS that holds
 * or hides space for those visitors applies only during a term.
 */
export function sponsoredCountries(day: string = sponsorshipDay(), barOnly = false): string {
  return [...new Set(SPONSORSHIPS.filter((s) => isActive(s, day) && (!barOnly || s.bar)).flatMap((s) => s.countries))].join(" ");
}

/** The sending currency a visitor country's links are priced from (Western Union deep-links per market). */
export const COUNTRY_SEND_CURRENCY: Readonly<Record<string, string>> = { US: "USD", CA: "CAD" };

/** "priority" for a route the sponsor named, else "other": the card's placement label in analytics. */
export function routeTier(s: Sponsorship, from: string, to: string): "priority" | "other" {
  return s.priorityRoutes.includes(`${from}-${to}`.toUpperCase()) ? "priority" : "other";
}

/**
 * The sponsor's offer where it applies: for a priced route, when the route's
 * sending currency is one the offer covers (a CAD route never gets a US
 * offer); on a route-less placement, when the visitor's country is, or for
 * every visitor with `everywhere` "offer", in its `elsewhere` wording outside
 * those countries. A placement whose quote already shows no fee (`quotedFee`
 * 0: Western Union USD→INR) leaves a fee offer out, since it would add
 * nothing the quote does not say.
 */
export function sponsorOffer(s: Sponsorship, from?: string | null, country?: string | null, quotedFee?: number | null): Sponsorship["offer"] {
  const o = s.offer;
  if (!o) return undefined;
  if (quotedFee != null && quotedFee <= 0) return undefined;
  if (from) return o.senders.includes(from.toUpperCase()) ? o : undefined;
  if (country && o.countries.includes(country.toUpperCase())) return o;
  return s.everywhere?.includes("offer") && o.elsewhere ? { ...o, ...o.elsewhere } : undefined;
}
