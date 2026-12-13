import type { MetadataRoute } from "next";
import { allCorridors } from "@/data/corridors";
import { getCountryDetails } from "@/data/corridor-details";
import { shouldNoindex } from "@/lib/corridor-tiers";
import { providers } from "@/data/providers";
import { blogPosts } from "@/data/blog-posts";
import { newsItems } from "@/data/news";
import { businessPages } from "@/data/business-pages";
import { wiseCountries } from "@/data/wise-iban";
import { getSwiftCountries } from "@/data/swift-codes";
import { getProviderReview, providerReviews } from "@/data/provider-reviews";
import { authors } from "@/data/authors";
import { getAllInsights, corridorToSlug } from "@/lib/rate-history";
import { getDataUpdatedDate } from "@/lib/data-freshness";
import { INDEXED_BANK_SLUGS } from "@/lib/bank-comparisons";
import { GONE_CORRIDOR_SLUGS } from "@/lib/gone-corridors";
import { guideIsIndexable } from "@/lib/guide-status";
import { ALTERNATIVES_RENDERED_SLUGS } from "@/lib/provider-alternatives";
import { bingIndexable, newsIsIndexable } from "@/lib/seo-indexing";
import { BING_DEMAND_ROUTES, BING_DEMAND_WAVE_2, BING_DEMAND_WAVE_3, BING_DEMAND_WAVE_4 } from "@/data/search-engine-routes";
import { HUB_COPY_REVIEWED } from "@/lib/send-money-hub";
import {
  COMPARISON_CONTENT_DATE,
  IBAN_CONTENT_DATE,
  RATE_HISTORY_CONTENT_DATE,
  SWIFT_CONTENT_DATE,
  companyContentDate,
  pageUpdated,
  CORRIDOR_CONTENT_DATE,
  shownContentDate,
} from "@/lib/content-dates";
import { getTravelGuide } from "@/data/travel-guides";
import { alternativesPageRenders, corridorPageRenders } from "@/lib/route-map";
import { rateHistoryPageRenders } from "@/lib/route-map-rates";
import readerSavings from "@/data/research/reader-savings.json";
import { REVIEWED_INDEXABLE_ROUTES } from "@/data/reviewed-indexable-routes";
import {
  SITEMAP_IBAN_SLUGS,
  SITEMAP_COMPARISON_SLUGS,
  SITEMAP_PROVIDER_SLUGS,
  SITEMAP_RATE_PAIR_SLUGS,
  SITEMAP_RATE_HISTORY_SLUGS,
  SITEMAP_SWIFT_SLUGS,
  SITEMAP_BUSINESS_SLUGS,
} from "@/lib/sitemap-allowlists";

const SITE_URL = "https://sendmoneycompare.com";

// Stable date for hub/static pages — only update when content actually changes.
// Google's John Mueller: lastmod should reflect actual content changes, not
// deploy timestamps. Using `new Date()` here was inflating lastmod on every
// deploy, eroding Google's trust in the signal sitewide.
const STATIC_HUB_DATE = "2026-03-28";
const STATIC_CONTENT_DATE = "2026-03-01";

// Per-family dates, split out of STATIC_HUB_DATE.
//
// One constant covered /guides, /business, /business/[slug], /news, /tools,
// /about, /contact and every /iban and /swift-codes page. That conflates
// families with nothing in common: editing the business pages should not
// restamp /about, and leaving the constant alone means a family that DID change
// keeps claiming March. The 2026-09-07 content audit flagged exactly that —
// hub and trust pages dated March while carrying later material.
//
// Same discipline as the corridor/comparison/rate constants below: one date per
// family, bumped when that family's content actually changes.
const BUSINESS_CONTENT_DATE = "2026-09-07"; // measured cost figures + live tokens
const REVIEWED_ROUTES_DATE = "2026-09-24"; // round-2 freelance brief opened these
const BING_DEMAND_DATE = "2026-09-27";     // Bing earners reopened (round-3 plan)
const BING_DEMAND_WAVE_2_DATE = "2026-10-08"; // round-3 brief §3.1 + restored rate pairs
const BING_DEMAND_WAVE_3_DATE = "2026-10-18"; // AI-assistant referral evidence (rule 3)
const BING_DEMAND_WAVE_4_DATE = "2026-11-11"; // every rendered page open to Bing (rule 3, owner)
// Round-3 brief (2026-10-08/09) content changes — §6.1: "change lastmod only
// when the content genuinely changes", so each family that changed is restamped
// and nothing else is.
// IBAN_CONTENT_DATE, RATE_HISTORY_CONTENT_DATE, SWIFT_CONTENT_DATE and every page that prints an
// "Updated" date read from src/lib/content-dates.ts, the same constant the page
// shows (round-3 QA item 7; check:lastmod).

// Derived from the most recently modified scraped quotes file (shared with
// the WebSite.dateModified schema in [locale]/layout.tsx — single source of
// truth). Ensures lastmod on data-driven pages reflects when live data
// actually changed, not deploy time.
const DATA_UPDATED = getDataUpdatedDate();

// Stable content dates for the large TEMPLATED families.
//
// These pages carry live quote data, but the data is not what the page *says*.
// A corridor page's answer is "these are the cheapest providers for USD→INR";
// that answer changes when the ranking changes, not when a rate ticks from
// 94.72 to 94.75. Stamping all 437 with DATA_UPDATED meant 509 of 690 sitemap
// URLs claimed to have changed today — every day, forever.
//
// That is the pattern Google discounts, and it discounts lastmod SITEWIDE,
// so it also throws away the signal on pages where it is genuinely
// informative (a new guide, a news piece, a live converter).
//
// Per-corridor stamping from the quote rows was measured and rejected: every
// scraper file is 1–2 days old, so it produced just two distinct dates across
// 1,096 currency pairs — accurate, but no more informative than a constant.
//
// Each constant is the date that family's template or editorial content last
// actually changed, per git history. Bump one when you change that family —
// the same discipline STATIC_HUB_DATE already follows.
// CORRIDOR_CONTENT_DATE lives in content-dates.ts: the corridor page's WebPage.dateModified reads it too.
// COMPARISON_CONTENT_DATE (/compare, /banks, /companies profiles) lives in
// content-dates.ts: those pages print it as their "Updated" date.
const RATE_PAGE_CONTENT_DATE = "2026-09-01";  // /exchange-rates/* — inline quotes added

/**
 * The content date of a page's family, for lists that gather pages from many
 * families (reviewed routes, Bing earners). Their own date records when the
 * page was opened; a family edit after that is the later, truer lastmod.
 */
function familyDate(path: string, opened: string): string {
  const family =
    path.startsWith("/exchange-rates/history/") ? RATE_HISTORY_CONTENT_DATE
    : path.startsWith("/iban/") ? IBAN_CONTENT_DATE
    : path.startsWith("/send-money/") ? CORRIDOR_CONTENT_DATE
    : /^\/(compare|companies|banks)\//.test(path) ? COMPARISON_CONTENT_DATE
    : opened;
  return family > opened ? family : opened;
}

function entry(path: string, lastModified: string): MetadataRoute.Sitemap[number] {
  const url = path ? `${SITE_URL}/${path}` : SITE_URL;
  return { url, lastModified };
}

/**
 * Sitemap composition rule (re-curation May 20, 2026):
 *
 * After the May 8 deindex (420 submitted, 31 indexed = 7% acceptance rate),
 * the sitemap is now gated on real GSC signal: every content URL must have
 * earned ≥10 impressions in the 90-day window Feb 18 – May 19, 2026.
 *
 * The allowlists live in src/lib/sitemap-allowlists.ts and are mechanical —
 * they don't try to predict what should rank, only report what already has.
 * Regenerate them when a fresh GSC pull recalibrates the signal.
 *
 * Pages outside the allowlist stay live and crawlable via internal links;
 * they just aren't actively submitted. The point is to stop telling Google
 * "this is our recommended set" when 93% of the set hasn't earned its slot.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  // ── Static pages — always indexable, no GSC gating ──
  const staticPages: MetadataRoute.Sitemap = [
    entry("", DATA_UPDATED),
    // The hub's editorial date, not the daily data stamp (round-3 brief §4.4D:
    // a date that changes every day reads as automated).
    entry("send-money", HUB_COPY_REVIEWED),
    entry("companies", pageUpdated("/companies")),
    entry("compare", pageUpdated("/compare")),
    // /compare-money-transfer 301s to /compare since 2026-10-28 (round-4 brief
    // §2.2), so it is in neither sitemap.
    entry("guides", pageUpdated("/guides")),
    entry("iban", pageUpdated("/iban")),
    entry("swift-codes", pageUpdated("/swift-codes")),
    entry("about", STATIC_HUB_DATE),
    entry("contact", STATIC_HUB_DATE),
    entry("editorial-policy", STATIC_CONTENT_DATE),
    entry("how-we-review", STATIC_CONTENT_DATE),
    entry("methodology", pageUpdated("/methodology")),
    entry("privacy-policy", pageUpdated("/privacy-policy")),
    entry("terms", pageUpdated("/terms")),
    entry("for-ai", DATA_UPDATED),
    entry("remittance-cost-index", pageUpdated("/remittance-cost-index")),
    // Provider Consistency Index (added Sep 6 2026). The site-wide statement of
    // a finding that was previously only rendered as a per-corridor widget on
    // 212 pages, none of which Google has crawled. DATA_UPDATED because the
    // ranking is rebuilt from the quote history on every scrape.
    entry("provider-consistency", DATA_UPDATED),
    // SendScore definition page (added Sep 6 2026). The metric was published on
    // 965 corridor pages and defined nowhere — /methodology did not mention it,
    // and nothing could cite "SendScore" because no URL said what it was.
    entry("sendscore", DATA_UPDATED),
    // Provider alternatives (added Sep 20 2026). Eight curated pages, each
    // pricing one provider against the services quoting the SAME corridors —
    // the comparison the site could already make from its own data and had no
    // URL for. Submitted rather than held back on Bing demand data because the
    // demand gate is for combinatorial families that already exist in bulk;
    // these are eight editorial pages with a crawlable hub, closer to the
    // static entries above. DATA_UPDATED: every figure is rebuilt per scrape.
    entry("alternatives", pageUpdated("/alternatives")),
    ...ALTERNATIVES_RENDERED_SLUGS.map((slug) => entry(`alternatives/${slug}`, DATA_UPDATED)),
    // Research hub (added Sep 6 2026). Six datasets existed with no page
    // asserting that this site publishes original research, and no crawlable
    // path between them. Every headline on it is read from the dataset it
    // describes, so it cannot drift from the studies.
    // The hub's content date; each study's data date is printed on its card.
    entry("research", pageUpdated("/research")),
    entry("wrapped/2026", pageUpdated("/wrapped/2026")),
    // Transfer cost by amount (added Sep 6 2026). Every ranking on the site is
    // priced at $1,000; this measures what that hides from anyone sending $100,
    // which is most remittance senders. No $10,000 tier — only 11 providers
    // quote at that amount.
    entry("transfer-cost-by-amount", DATA_UPDATED),
    // Free tools hub + the two live calculators (added Jul 3 2026). Live: US
    // remittance tax (new 1% excise, high-intent 2026 query) and the FX markup
    // checker (live mid-market reference). The Fee Impact calculator at
    // /tools/fee-impact is intentionally NOT listed — it ships dark (noindex)
    // until we launch it. Each page's content date, not the data's: the live
    // blocks refresh every scrape, which is what a page-level "Updated" must
    // not track (round-3 brief §4.4D).
    entry("tools", pageUpdated("/tools")),
    entry("tools/us-remittance-tax", pageUpdated("/tools/us-remittance-tax")),
    entry("tools/fx-markup-checker", pageUpdated("/tools/fx-markup-checker")),
    entry("tools/salary-abroad", pageUpdated("/tools/salary-abroad")),
    // Crypto cash-out cluster (added Jul 3 2026, DESITEMAPPED 2026-09-01).
    // The editorial is genuinely unique — 12.2% intra-family 8-gram similarity,
    // hand-authored per country, not templated shells. But the pages are thin
    // (~550 body words) and a live 90-day pull returned 15 GA4 sessions, 1 key
    // event and ZERO Google impressions across all 7. Thin plus no demand is
    // the scaled-content profile, so they are noindexed and off the sitemap.
    // They stay live and internally linked — the traffic and AI citations they
    // do earn are unaffected. Re-add a page once it shows real demand.
    // Flagship data-story (live-computed bank-vs-app cost index). Not a
    // blog-posts.ts guide — it's a dedicated live route, so it's listed here
    // explicitly. DATA_UPDATED because its figures refresh with each scrape.
    entry("guides/bank-vs-app-transfer-cost-2026", DATA_UPDATED),
    entry("guides/best-day-to-send-money-abroad", pageUpdated("/guides/best-day-to-send-money-abroad")),
    entry("guides/fx-cost-vs-purchasing-power", pageUpdated("/guides/fx-cost-vs-purchasing-power")),
    // Reader-choice study: GA4 provider choices priced against the quote
    // archive (scripts/build-reader-savings.ts). Inputs are frozen, so its
    // lastModified is the dataset date, not every scrape.
    entry("guides/how-much-can-you-save-comparing-money-transfers", readerSavings.generatedAt),
    // First-transfer offer study (scripts/build-first-transfer-offers.ts, run
    // by hand). Its content date, not the data date (rule 16).
    entry("guides/are-money-transfer-promotions-worth-it", pageUpdated("/guides/are-money-transfer-promotions-worth-it")),
    // Dedicated guide: best apps to send money from the US — standalone page
    // with 4 schema types, OG image, and full FAQ (added 2026-06-30).
    entry("guides/best-apps-to-send-money-from-us-2026", pageUpdated("/guides/best-apps-to-send-money-from-us-2026")),
    entry("exchange-rates", pageUpdated("/exchange-rates")),
    // Restored Jun 22 2026 — 1,410 Bing impr + 1,389 AI citations were landing
    // on this URL while it 404'd after its Jun 20 retirement. Live-computed
    // rates, statically prerendered (revalidate hourly), so DATA_UPDATED.
    entry("currency-converter", pageUpdated("/currency-converter")),
    // Trust + authorship pages. All four were indexable but unsubmitted — the
    // "index:yes / sitemap:no" contradiction the May 8 2026 deindex was traced
    // to — while their siblings /privacy-policy and /terms were listed. Author
    // pages carry the E-E-A-T signal Google looks for on YMYL finance content,
    // so they belong in the submitted set rather than being noindexed.
    ...authors.map((a) => entry(`about/${a.slug}`, STATIC_CONTENT_DATE)),
    entry("corrections", pageUpdated("/corrections")),
    entry("cookies", pageUpdated("/cookies")),
    entry("disclaimer", STATIC_CONTENT_DATE),
    entry("news", pageUpdated("/news")),
    entry("business", pageUpdated("/business")),
    // Live Business/B2B payment-provider cost comparison tool. Added Jun 22 2026
    // to capture the highest-AI-citation-share B2B query cluster ("lowest fees
    // international business payments providers comparison" — 763 cites/79%
    // share). Live-computed figures, statically prerendered (revalidate hourly).
    entry("business/compare", DATA_UPDATED),
  ];

  // ── Corridors: GSC-allowlisted earners PLUS head-term flagships ──
  // The allowlist gates on ≥10 GSC impressions in 90d. But head-terms (e.g.
  // usa-to-india) were stuck in a chicken-and-egg trap: excluded from the
  // sitemap for never earning impressions, and unable to earn impressions
  // because Google never discovered them ("URL is unknown to Google", 2026-06).
  // HEAD_CORRIDOR_SLUGS breaks that loop by submitting them on demand-merit —
  // same rationale as bank pages below. They're force-Tier-1 so shouldNoindex
  // is false. Also defensively exclude retired (410) slugs.
  // Still filter Tier-3 (zero data → noindex/404) so we never submit a
  // contradictory noindex/404 URL.
  // Submit EVERY indexable corridor, not a subset of them. shouldNoindex is the
  // single authority (Tier 1 indexable; Tier 2 only once allowlisted; Tier 3
  // never), so filtering on it alone guarantees sitemap membership and robots
  // agree in both directions — no page claiming `index, follow` from off the
  // sitemap, and no submitted URL that serves noindex.
  //
  // Previously this AND-ed the allowlist on top, which submitted 44 of 1,176
  // indexable corridors. Listing the full eligible set helps discovery;
  // omission is not a noindex directive, and inclusion cannot guarantee indexing.
  // The tier-based shouldNoindex() pre-filter is gone: indexability is decided
  // once, by routeIsIndexable() at the bottom of this file, on measured
  // duplication rather than on provider count. Retired slugs still drop out —
  // those are 410s and must never be submitted.
  const corridorPages: MetadataRoute.Sitemap = allCorridors
    .filter((c) => !GONE_CORRIDOR_SLUGS.has(c.slug))
    .map((c) => entry(`send-money/${c.slug}`,
      [CORRIDOR_CONTENT_DATE, c.editorialUpdatedAt, !c.isCurrencyCorridor ? getCountryDetails(c.toCountry, c.toCurrency)?.editorialUpdatedAt : undefined]
        .filter((date): date is string => !!date).sort().at(-1)!));

  // ── Provider reviews ──
  const reviewedSlugs = new Set(providerReviews.map((r) => r.slug));
  const providerPages: MetadataRoute.Sitemap = providers
    .filter((p) => reviewedSlugs.has(p.slug) && SITEMAP_PROVIDER_SLUGS.has(p.slug))
    .map((p) => entry(`companies/${p.slug}`, companyContentDate(getProviderReview(p.slug), p.slug)));

  // ── Head-to-head comparison pages ──
  const comparisonPages: MetadataRoute.Sitemap = [...SITEMAP_COMPARISON_SLUGS].map((slug) =>
    entry(`compare/${slug}`, COMPARISON_CONTENT_DATE),
  );

  // ── Editorial guides ──
  // Same predicate the guide route uses for robots, so a submitted guide is
  // always an indexable one. See src/lib/guide-status.ts.
  const guidePages: MetadataRoute.Sitemap = blogPosts
    .filter(guideIsIndexable)
    .map((post) => entry(`guides/${post.slug}`, post.updatedAt));

  // ── News articles ──
  const newsPages: MetadataRoute.Sitemap = newsItems
    .filter((item) => newsIsIndexable(item.slug))
    // A revised story prints "Updated <updatedAt>" beside its publication date;
    // the lastmod states the same day (check:lastmod).
    .map((item) => entry(`news/${item.slug}`, item.updatedAt || item.publishedAt));

  // ── Exchange-rate pages ──
  const ratePages: MetadataRoute.Sitemap = [...SITEMAP_RATE_PAIR_SLUGS].map((pair) =>
    entry(`exchange-rates/${pair}`, RATE_PAGE_CONTENT_DATE),
  );

  // ── Rate history pages ──
  const rateHistoryHub: MetadataRoute.Sitemap = [entry("exchange-rates/history", pageUpdated("/exchange-rates/history"))];
  const rateHistoryPages: MetadataRoute.Sitemap = getAllInsights(2)
    .filter((i) => SITEMAP_RATE_HISTORY_SLUGS.has(corridorToSlug(i.corridor)))
    .map((i) => entry(`exchange-rates/history/${corridorToSlug(i.corridor)}`, RATE_HISTORY_CONTENT_DATE));

  // ── IBAN country pages ──
  const ibanPages: MetadataRoute.Sitemap = wiseCountries
    .filter((c) => c.slug && SITEMAP_IBAN_SLUGS.has(c.slug))
    .map((c) => entry(`iban/${c.slug}`, IBAN_CONTENT_DATE));

  // ── SWIFT country pages ──
  const swiftPages: MetadataRoute.Sitemap = getSwiftCountries()
    .filter((c) => SITEMAP_SWIFT_SLUGS.has(c.slug))
    .map((c) => entry(`swift-codes/${c.slug}`, SWIFT_CONTENT_DATE));

  // ── B2B/business landing pages ──
  // Same as corridors: the demand allowlist no longer gates submission —
  // routeIsIndexable() does, on measured duplication.
  const businessHubPages: MetadataRoute.Sitemap = businessPages
    .map((p) => entry(`business/${p.slug}`, BUSINESS_CONTENT_DATE));

  // ── Bank international-transfer-cost pages (pilot set: 5 banks) ──
  // Marketing surface backed by live Wise-comparison-API data. Submitted to
  // sitemap from day one because each page is hand-curated metadata + live
  // data, not auto-generated thin content; demand justifies inclusion before
  // GSC impressions accumulate.
  const bankPages: MetadataRoute.Sitemap = [
    entry("banks", COMPARISON_CONTENT_DATE),
    // Only indexable pilots (hsbc, chase). wells-fargo/lloyds/barclays dropped
    // 2026-06-21 — 0 traction on both engines, now noindexed (see
    // banks/[slug]/page.tsx INDEXED_BANK_SLUGS — single source of truth).
    ...[...INDEXED_BANK_SLUGS].map((slug) => entry(`banks/${slug}`, COMPARISON_CONTENT_DATE)),
  ];

  // 2026-09-20 — the submitted set IS the indexable set, and both are the
  // measured set. Every family is assembled as before, then filtered through
  // routeIsIndexable(), which reads the duplication-derived allowlist that
  // scripts/build-indexable-routes.ts generates. A page is submitted when it
  // came in under the duplication threshold on the last build, or when it is
  // in an exempt family (guides, research, the nav hubs, legal pages).
  //
  // Assembling then filtering — rather than dropping families here — is what
  // keeps sitemap membership, robots and canonical from disagreeing, which is
  // what the May 8 2026 deindex was traced to. The same predicate drives the
  // page-level `robots` via robotsFor().
  // ── Routes opened by the round-2 freelance brief (2026-09-24) ──
  // Families above already cover most of these once routeIsIndexable() admits
  // them; this catches the ones no family assembles (travel, cash-out, rate
  // history outside the demand allowlist, unreviewed companies). Duplicates
  // are dropped below, first occurrence wins, so a family's own lastmod stands.
  const reviewedPages: MetadataRoute.Sitemap = [...REVIEWED_INDEXABLE_ROUTES].map((path) =>
    entry(path.replace(/^\//, ""), familyDate(path, REVIEWED_ROUTES_DATE)),
  );

  // ── Bing earners reopened 2026-09-27 (round-3 plan) ──
  // Served `googlebot: noindex`, so they belong in this sitemap — the one Bing
  // reads — and never in sitemap-google.xml, which filters by googleIndexable().
  const WAVE_2 = new Set(BING_DEMAND_WAVE_2);
  const WAVE_3 = new Set(BING_DEMAND_WAVE_3);
  const WAVE_4 = new Set(BING_DEMAND_WAVE_4);
  const waveDate = (path: string) =>
    WAVE_4.has(path) ? BING_DEMAND_WAVE_4_DATE
    : WAVE_3.has(path) ? BING_DEMAND_WAVE_3_DATE : WAVE_2.has(path) ? BING_DEMAND_WAVE_2_DATE : BING_DEMAND_DATE;
  const bingDemandPages: MetadataRoute.Sitemap = [...BING_DEMAND_ROUTES]
    .map((path) => entry(path.replace(/^\//, ""), familyDate(path, waveDate(path))));

  // 2026-09-27: this is the Bing sitemap (the one robots.txt has always named).
  // Google gets sitemap-google.xml, the googleIndexable() subset of this list.
  const seen = new Set<string>();
  return [
    ...staticPages,
    ...corridorPages,
    ...providerPages,
    ...comparisonPages,
    ...guidePages,
    ...newsPages,
    ...ratePages,
    ...rateHistoryHub,
    ...rateHistoryPages,
    ...ibanPages,
    ...swiftPages,
    ...businessHubPages,
    ...bankPages,
    ...reviewedPages,
    ...bingDemandPages,
  ]
    .filter((e) => {
      const path = new URL(e.url).pathname;
      // Apply availability to every source, including corridorPages and
      // reviewedPages. Filtering only bingDemandPages let unavailable routes
      // re-enter through those other lists after a fresh quote scrape.
      if (path.startsWith("/send-money/") && !corridorPageRenders(path.slice("/send-money/".length))) return false;
      // The same for the other families whose pages come and go with the
      // scraped data. BING_DEMAND_WAVE_4 names all eight /alternatives pages;
      // on 2026-11-19 PayPal had no $1,000 quote, its page did not render,
      // the list still submitted it, and check:indexing failed three builds.
      if (path.startsWith("/alternatives/") && !alternativesPageRenders(path.slice("/alternatives/".length))) return false;
      if (path.startsWith("/exchange-rates/history/") && !rateHistoryPageRenders(path.slice("/exchange-rates/history/".length))) return false;
      return bingIndexable(path);
    })
    .filter((e) => !seen.has(e.url) && !!seen.add(e.url))
    // A page that prints its content date gets that date as lastmod, whichever
    // list it came in through (reviewed routes stamp the day they were opened,
    // 2026-09-24, over /travel guides dated June). check:lastmod enforces it.
    .map((e) => {
      const shown = shownContentDate(new URL(e.url).pathname, (slug) => getTravelGuide(slug)?.updatedDate, getProviderReview);
      return shown ? { ...e, lastModified: shown } : e;
    });
}
