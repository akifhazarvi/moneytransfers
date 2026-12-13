/**
 * Single source of truth for the "don't noindex this" allowlists.
 *
 * NOTE — these intentionally diverge from src/lib/sitemap-allowlists.ts:
 *
 * - sitemap-allowlists are the strict "we actively bet on these to rank"
 *   set (≥10 GSC impressions in 90d). They drive which URLs are submitted
 *   in sitemap.xml.
 *
 * - The lists below are the looser "don't actively prune" set. A page can
 *   be off the sitemap but still indexable — staying out of sitemap means
 *   "we don't claim this is a recommended set," noindex means "actively
 *   take this out of Google's index." The May 2026 deindex collapse was
 *   caused in part by bulk-noindexing thin pages; we don't want to repeat
 *   that signal by tying noindex to the (strict) sitemap allowlist.
 *
 * Re-export under the SITEMAP_* names so callers in page files keep working
 * after the consolidation refactor — both lists still exist, they just
 * answer different questions.
 */

import { SITEMAP_RATE_HISTORY_SLUGS, SITEMAP_NEWS_SLUGS } from "./sitemap-allowlists";

/** IBAN country pages that should NOT be noindexed (broader than sitemap). */
export const INDEXED_IBAN_SLUGS = new Set<string>([
  "uk", "germany", "france", "netherlands", "spain",
  "italy", "denmark", "belgium", "austria", "ireland",
  "portugal", "sweden", "switzerland", "poland", "norway",
  "pakistan",
  "turkey", "romania", "czechia", "hungary", "croatia",
  "finland", "greece", "cyprus", "luxembourg",
  // bahrain removed 2026-06-05: 3 GSC impr / 0 clicks in 90d, not a Bing
  // winner — noindexed to concentrate crawl budget (Google: crawled-not-indexed).
  "united-arab-emirates", "saudi-arabia", "qatar", "kuwait",
  "jordan", "egypt", "israel", "brazil", "ukraine", "georgia",
  // Added 2026-05-20: new GSC-validated sitemap entries that also need
  // to be indexable (otherwise they get submitted but blocked).
  "andorra", "costa-rica", "el-salvador", "lithuania", "monaco", "slovakia",
]);

/** SWIFT country pages that should NOT be noindexed (broader than sitemap). */
export const INDEXED_SWIFT_SLUGS = new Set<string>([
  // 2026-06-05: removed 8 SWIFT slugs (france, germany, nepal, colombia, peru,
  // united-arab-emirates, china, bangladesh) — each <10 GSC impr / 0 clicks in
  // 90d and not a Bing winner (not in SITEMAP_SWIFT_SLUGS). Noindexed to
  // concentrate crawl/index budget on pages Google actually serves.
  // NOTE: sri-lanka KEPT — 140 Bing impr/1 click (sitemap winner), Google-dead
  // but valuable on Bing; noindex would kill it everywhere.
  "united-kingdom", "united-states", "india", "pakistan",
  "netherlands", "canada", "australia",
  "hong-kong", "singapore", "south-africa", "ireland", "new-zealand",
  "philippines", "nigeria", "mexico",
  "japan", "south-korea", "thailand", "indonesia", "malaysia",
  "brazil", "kenya", "ghana", "sri-lanka",
  "turkiye", "egypt", "morocco",
  // GSC-validated for sitemap inclusion too:
  "georgia",
  // 2026-06-22: re-added united-arab-emirates — 49 Bing impr/1 click in the
  // Jun 23 BWT Page Traffic export. Removed Jun 5 on GSC-only signal, but it's
  // a live Bing earner; noindexing it would kill it on the channel that
  // actually ranks the site (same rationale as sri-lanka above).
  "united-arab-emirates",
]);

/**
 * Rate history pages: noindex set IS the sitemap set (these pages are
 * truly thin without strong signal — 167 of 179 history pages have 0-9
 * impressions at position 65-80 and burn crawl budget).
 */
export const INDEXED_HISTORY_SLUGS = SITEMAP_RATE_HISTORY_SLUGS;

/**
 * Decide whether a request path should receive an X-Robots-Tag: noindex header.
 *
 * Recall matters more than precision here — missing a noindex case means
 * Googlebot keeps wasting renders, while over-flagging a route is harmless
 * (the page metadata already determines real index/noindex).
 */

/**
 * 2026-09-20 — INDEXABLE SURFACE, narrowed to editorial + hubs.
 *
 * Owner decision after the September audit: the index should contain the
 * homepage, the guides, the news desk and the pages the navigation actually
 * points at. Everything generated per-slug from a template stays live and
 * crawlable for readers and AI assistants, but stops asking to be indexed.
 *
 * The reasoning is that a templated child page cannot carry the site's
 * argument. Measured across the family, a corridor page ran 4,700 words with
 * 43-107 found nowhere else; /companies pages without an editorial review sat
 * at 144. Those pages are useful to somebody who lands on them and weak as
 * index candidates, and the index-quality average is what the March 2026
 * reassessment moved against.
 *
 * COST, recorded because it is real and was accepted: this removes the
 * long-tail entry points that earn on Bing and that AI assistants cite most
 * (corridor pages were the highest-citation surface at 76%). Reversing it is
 * a one-line change to KEEP_INDEXABLE below plus the sitemap blocks.
 *
 * Kept indexable:
 *   ""                      homepage
 *   guides, news            editorial, written per page
 *   the six nav hubs        send-money, compare, companies, exchange-rates,
 *                           business, guides — hub pages only, not children
 *   static/legal/data pages about, methodology, editorial-policy, research, …
 */
import indexableRoutes from "@/data/scraped/indexable-routes.json";
import { RANKING_CORRIDOR_SLUGS } from "./ranking-corridors";
import { REVIEWED_INDEXABLE_ROUTES } from "@/data/reviewed-indexable-routes";
import { FOOTER_IBAN_LINKS, FOOTER_SWIFT_LINKS } from "@/data/footer-reference-links";
import { BING_CLOSED_ROUTES, BING_DEMAND_ROUTES, GOOGLE_HIDDEN_PREFIXES, GOOGLE_HIDDEN_ROUTES, GOOGLE_RELEASED_ROUTES, GOOGLE_WITHDRAWN_ROUTES } from "@/data/search-engine-routes";

/**
 * 2026-09-26: the IBAN and SWIFT pages the footer links on every page.
 * Owner decision after the September 26 SiteLiner recheck: reopened as Bing
 * earners once their templates were de-duplicated (data FAQs, no repeated
 * quick-reference card, no fixed "other countries" rail). Not submitted in the
 * sitemap — IBAN and SWIFT are the documented "indexable but unsubmitted"
 * families (see BROADER_THAN_SITEMAP in scripts/check-indexing.ts).
 */
const FOOTER_REFERENCE_ROUTES = new Set<string>(
  [...FOOTER_IBAN_LINKS, ...FOOTER_SWIFT_LINKS].map((link) => link.href),
);

/**
 * Routes measured under the duplication threshold, plus the exempt families.
 * Generated by scripts/build-indexable-routes.ts — see that file for the
 * policy and for why guides and research are exempt from the measure.
 */
const INDEXABLE = new Set<string>(indexableRoutes.routes as string[]);

/**
 * True when this path is an index candidate.
 *
 * Membership is measured, not asserted: a page is in because its duplicate
 * share came in under the threshold on the last build, or because it is in an
 * exempt family. A route absent from the generated list — including any route
 * added since the list was last built — is treated as NOT indexable, which is
 * the safe direction: a new page joins the index on the next regeneration
 * rather than by default.
 */
const ALWAYS_INDEXABLE_TOP = new Set<string>([
  "", "guides", "research", "news",
  "sendscore", "provider-consistency", "remittance-cost-index",
  "transfer-cost-by-amount", "tools",
  "send-money", "compare", "companies", "exchange-rates", "business",
  "about", "contact", "methodology", "how-we-review", "editorial-policy",
  "privacy-policy", "terms", "cookies", "disclaimer", "corrections", "for-ai",
  "currency-converter",
  // the year-in-review editions (/wrapped/2026): original research, one page a year
  "wrapped",
]);
const HUB_ONLY = new Set<string>([
  "send-money", "compare", "companies", "exchange-rates", "business",
]);

/**
 * The exempt families, evaluated at RUNTIME rather than read from the
 * generated list.
 *
 * This matters for pages that did not exist when the list was last built. A
 * guide merged after the last regeneration is absent from
 * indexable-routes.json, and without this check it would publish as noindex
 * and stay that way until someone re-ran the generator — the opposite of what
 * exempting guides was for. Mirrors alwaysIndexable() in
 * scripts/build-indexable-routes.ts; change both together.
 */
function alwaysIndexable(pathname: string): boolean {
  const parts = pathname.replace(/^\/+/, "").replace(/\/$/, "").split("/").filter(Boolean);
  const top = parts[0] ?? "";
  if (!ALWAYS_INDEXABLE_TOP.has(top)) return false;
  if (parts.length > 1 && HUB_ONLY.has(top)) return false;
  return true;
}

export function routeIsIndexable(pathname: string): boolean {
  const clean = "/" + pathname.replace(/^\/+/, "").replace(/\/$/, "");
  const path = clean === "/" ? "/" : clean;

  // A corridor with a verified click in the trailing 90 days stays indexable
  // whatever it measures. Noindexing a page that demonstrably earns clicks to
  // improve a duplication ratio is the wrong trade, and after the 2026-09-20
  // re-verification this is a very short list — two URLs, both re-checked
  // against live GSC rather than inherited. See ranking-corridors.ts.
  const corridor = path.startsWith("/send-money/") ? path.slice("/send-money/".length) : "";
  if (corridor && RANKING_CORRIDOR_SLUGS.has(corridor)) return true;

  // 2026-09-24: routes the round-2 freelance brief opened for indexing. Owner
  // decision that the brief outranks the duplication measure for these paths.
  // See src/data/reviewed-indexable-routes.ts.
  if (REVIEWED_INDEXABLE_ROUTES.has(path)) return true;
  if (FOOTER_REFERENCE_ROUTES.has(path)) return true;

  return alwaysIndexable(path) || INDEXABLE.has(path);
}

/**
 * News articles: indexable when the demand allowlist carries them or the
 * round-2 freelance brief opened them. Shared by the article route and
 * sitemap.ts so the two cannot disagree.
 */
export function newsIsIndexable(slug: string): boolean {
  return SITEMAP_NEWS_SLUGS.has(slug) || REVIEWED_INDEXABLE_ROUTES.has(`/news/${slug}`);
}

function cleanPath(pathname: string): string {
  const clean = "/" + pathname.replace(/^\/+/, "").replace(/\/$/, "");
  return clean === "/" ? "/" : clean;
}

/**
 * 2026-09-27 — one decision per search engine (round-3 freelance plan).
 *
 * routeIsIndexable() above is the Google gate: measured duplication, reviewed
 * routes, footer pages, ranking corridors. Google is the engine that does not
 * index the site, and the gate exists to control what its quality systems see.
 * Bing is the engine that earns, and on 2026-09-20 the same gate — sent as a
 * generic `robots: noindex` — removed Bing earners from Bing too. So:
 *
 *   googleIndexable  = the gate, minus pages hidden from Googlebot
 *   bingIndexable    = the gate, plus pages with Bing demand
 *
 * Both lists live in src/data/search-engine-routes.ts. A page that is
 * Bing-only is served `robots: index` with `googlebot: noindex` — in the
 * metadata AND in X-Robots-Tag, both derived from xRobotsTagFor()/robotsFor()
 * below, so the header can never contradict the page (the 2026-09-24 bug).
 */
function googleHidden(path: string): boolean {
  // A ranking URL must never serve noindex to anyone — check:ranking.
  const corridor = path.startsWith("/send-money/") ? path.slice("/send-money/".length) : "";
  if (corridor && RANKING_CORRIDOR_SLUGS.has(corridor)) return false;
  if (GOOGLE_HIDDEN_ROUTES.has(path)) return true;
  return GOOGLE_HIDDEN_PREFIXES.some((prefix) => path.startsWith(prefix) && path.length > prefix.length);
}

/** Index candidate for Google: submitted in sitemap-google.xml. */
export function googleIndexable(pathname: string): boolean {
  const path = cleanPath(pathname);
  // A round-4 withdrawal (§0.1) outranks everything below, release batches and
  // ranking corridors included: Googlebot gets noindex, Bing keeps the page.
  if (GOOGLE_WITHDRAWN_ROUTES.has(path)) return false;
  // A §3.4 release batch (search-engine-routes.ts) outranks the hidden lists:
  // the page passed QA and is released to Google on purpose. It must already
  // be a Bing earner (bingIndexable), so it is in sitemap.xml and renders.
  if (GOOGLE_RELEASED_ROUTES.has(path) && bingIndexable(path)) return true;
  return routeIsIndexable(path) && !googleHidden(path);
}

/** Index candidate for Bing and every engine that reads the generic robots tag. */
export function bingIndexable(pathname: string): boolean {
  const path = cleanPath(pathname);
  // A pruning decision (BING_PRUNE_TEST, 2026-12-13) closes a page to every engine.
  if (BING_CLOSED_ROUTES.has(path)) return false;
  // A page withdrawn from Google stays open to Bing (round-4 brief §0.1: "Keep
  // them in sitemap.xml, with the general meta robots set to index, follow").
  return routeIsIndexable(path) || BING_DEMAND_ROUTES.has(path) || GOOGLE_WITHDRAWN_ROUTES.has(path);
}

type RobotsMeta =
  | { index: false; follow: true }
  | {
      index: true;
      follow: true;
      "max-image-preview": "large";
      "max-snippet": -1;
      googleBot: { index: false; follow: true };
    };

/** Metadata `robots` value for a path: undefined when indexable everywhere. */
export function robotsFor(pathname: string): RobotsMeta | undefined {
  if (googleIndexable(pathname)) return undefined;
  // Bing-only: open to Bing with the same snippet and image allowances the
  // layout gives every indexable page, so Copilot may quote it in full.
  if (bingIndexable(pathname)) {
    return {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      googleBot: { index: false, follow: true },
    };
  }
  return { index: false, follow: true };
}

/**
 * X-Robots-Tag value for a path, or null for none. Mirrors robotsFor()
 * exactly. Google honours a header noindex as binding, so the header may never
 * say more than the page does — it used to add family rules of its own, and
 * the 2026-09-24 re-check found /swift-codes pages whose meta said `index`
 * while the header said `noindex`.
 */
export function xRobotsTagFor(pathname: string): string | null {
  if (googleIndexable(pathname)) return null;
  if (bingIndexable(pathname)) return "googlebot: noindex, follow";
  return "noindex, follow";
}
