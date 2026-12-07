/**
 * Corridor Tier Classification for Crawl Budget Optimization
 *
 * Classifies every corridor page into 3 tiers based on real data quality:
 *   Tier 1: Editorial corridors OR corridors with 5+ providers → always index
 *   Tier 2: 2-4 providers with data OR country pages with ≥1 provider → index (conditional value)
 *   Tier 3: Zero provider data, template only → noindex + remove from sitemap
 *
 * This module drives both sitemap.ts (which corridors to submit) and
 * the corridor page metadata (which corridors get noindex).
 */

import { quotesByCorridor, unrankedByCorridor } from "@/lib/unified-quotes";
import recentProviders from "@/data/corridor-recent-providers.json";
import { SITEMAP_CORRIDOR_SLUGS } from "@/lib/sitemap-allowlists";
import { HEAD_CORRIDOR_SLUGS } from "@/lib/head-corridors";
import { RANKING_CORRIDOR_SLUGS } from "@/lib/ranking-corridors";
import { corridors as editorialCorridors } from "@/data/corridors";

export type CorridorTier = 1 | 2 | 3;

/** Slugs with hand-written editorial content (corridors.ts editorial array) */
const EDITORIAL_SLUGS = new Set(editorialCorridors.map((c) => c.slug));

/**
 * Wave 3 noindex override (added 2026-05-22).
 *
 * These corridors are in EDITORIAL_SLUGS (so the tier classifier would mark
 * them Tier 1 = always indexable), but a 90-day GSC pull shows ZERO queries,
 * ZERO impressions, ZERO clicks — pure demand failures. Leaving them indexable
 * wastes crawl budget and adds noise to the brand's perceived topical focus.
 *
 * They stay in EDITORIAL_SLUGS (so the page still renders and the cross-link
 * graph still works) but receive a noindex tag, matching the
 * "kill thin pages, don't add new ones" directive from May 22 2026.
 *
 * Promote OUT of this set if any of them earns ≥5 GSC impressions in a
 * 30-day window — same readmit policy as the auto-generated /compare pages.
 */
const WAVE3_NOINDEX_SLUGS = new Set<string>([
  // ── Original Wave 3 (2026-05-22) — editorial corridors with 0 90d GSC ──
  "denmark-to-philippines",
  "finland-to-philippines",
  "norway-to-philippines",
  "netherlands-to-philippines",
  "greece-to-poland",
  "czech-republic-to-germany",
  "aud-to-bdt",
  // ── Wave 4 (2026-05-25) — corridors with 0 Bing AND 0 GSC over 90d ──
  // Confirmed dead by cross-referencing Bing Webmaster Tools Page Traffic
  // Report (5/26/2026) against GSC 90d data. These corridors don't earn
  // impressions on either engine; they're auto-generated editorial slugs
  // that haven't found demand. Excluded: 8 deep-content corridors
  // (china-to-*, denmark-to-colombia/france/malaysia, ireland-to-bangladesh)
  // because they have recently-shipped editorial content.
  "aud-to-cad", "aud-to-cny", "aud-to-cop", "aud-to-eur", "aud-to-fjd",
  "aud-to-idr", "aud-to-lkr", "aud-to-usd", "aud-to-vnd",
  "australia-to-bangladesh", "australia-to-brazil", "australia-to-guatemala",
  "australia-to-indonesia", "australia-to-japan", "australia-to-kenya",
  "australia-to-mexico", "australia-to-morocco", "australia-to-nepal",
  "australia-to-pakistan", "australia-to-philippines", "australia-to-south-africa",
  "australia-to-sri-lanka", "australia-to-tanzania", "australia-to-thailand",
  "australia-to-turkey", "australia-to-uae", "australia-to-uganda",
  "austria-to-turkey",
  "belgium-to-australia", "belgium-to-morocco", "belgium-to-pakistan",
  "cad-to-bdt", "cad-to-eur", "cad-to-gbp", "cad-to-ghs", "cad-to-hkd", "cad-to-mxn",
  "canada-to-australia", "canada-to-bangladesh", "canada-to-cameroon",
  "canada-to-china", "canada-to-egypt", "canada-to-fiji", "canada-to-ghana",
  "canada-to-indonesia", "canada-to-jamaica", "canada-to-malaysia",
  "canada-to-mexico", "canada-to-nepal", "canada-to-nigeria", "canada-to-pakistan",
  "canada-to-poland", "canada-to-romania", "canada-to-vietnam",
  "denmark-to-bangladesh", "denmark-to-brazil", "denmark-to-china",
  "germany-to-ghana",
]);

/**
 * Count the providers quoting a currency pair: the larger of the providers in
 * the current snapshot and the most that quoted it on any day of the last 14
 * (corridor-recent-providers.json, built in prebuild from the guarded history).
 *
 * Owner decision 2026-12-07: counting the snapshot alone made a page's tier —
 * and with it whether the page renders, is indexed and is in the sitemap —
 * fall the day one scraper failed. TapTap's partner API and Instarem's
 * maintenance took 27 corridor pages to 404 at once, and Bing drops a page that
 * 404s. A genuine loss still takes the page away, 14 days later. The history
 * keeps only the 100-unit send, so it can undercount (OFX, SkyRemit, ₹100
 * routes); taking the larger of the two never lowers a count.
 *
 * Only while the route still shows at least one row, ranked or labelled
 * (stale, above-market, implausible): the page's soft-404 guard answers a route
 * with no rows at all with notFound(), so counting it as alive would put a 404
 * in the sitemap (three INR routes on 2026-12-07, after Instarem's old writer
 * emptied its file). A scraper that fails now keeps its last file, so its rows
 * stay on the page as stale and the route keeps its count.
 */
function getProviderCount(fromCurrency: string, toCurrency: string): number {
  const key = `${fromCurrency}_${toCurrency}`;
  const quotes = quotesByCorridor[key];
  const current = quotes && quotes.length > 0 ? new Set(quotes.map((q) => q.providerSlug)).size : 0;
  const hasRows = current > 0 || (unrankedByCorridor[key]?.length ?? 0) > 0;
  if (!hasRows) return 0;
  const recent = (recentProviders.pairs as Record<string, number>)[key] ?? 0;
  return Math.max(current, recent);
}

/**
 * Classify a corridor into tiers.
 */
export function getCorridorTier(
  slug: string,
  fromCurrency: string,
  toCurrency: string,
  isCountryPage?: boolean,
): CorridorTier {
  // Tier 1: pages Google/Bing actually rank. This check comes FIRST — ahead of
  // the Wave-3 override and the provider count — because a page that ranks is
  // by definition not thin, whatever its provider count says. See
  // src/lib/ranking-corridors.ts for the GSC evidence behind each slug.
  if (RANKING_CORRIDOR_SLUGS.has(slug)) return 1;

  // Tier 1: Editorial corridors always indexed
  if (EDITORIAL_SLUGS.has(slug)) return 1;

  const providerCount = getProviderCount(fromCurrency, toCurrency);

  // Tier 1: Rich comparison data (5+ providers)
  if (providerCount >= 5) return 1;

  // Tier 2: Meaningful data (2-4 providers). Single-provider pages used to
  // qualify here but Google flagged ~400 of them as soft 404 — a one-row
  // comparison table reads as "no real comparison" to the quality classifier.
  // Demote to Tier 3 so they 404 instead of rendering a thin shell.
  if (providerCount >= 2) return 2;

  // Tier 2: Country pages with at least one provider — navigational hubs with
  // real comparison data. Country pages with zero providers are pure shells:
  // no comparison table, no quotes, nothing a user can act on. Demoting them
  // to Tier 3 stops Google from burning crawl budget on 25 empty pages.
  if (isCountryPage && providerCount >= 1) return 2;

  // Tier 3: No data or single-provider — too thin to index.
  return 3;
}

/**
 * Should this corridor appear in the sitemap?
 *
 * After GSC showed 882 sitemap URLs vs 31 indexed pages (May 8), curate
 * harder: editorial corridors only. The auto-generated currency × country
 * pairs stay live and crawlable via internal links — but Google clearly
 * isn't trusting the sitemap when 96% of submitted URLs aren't indexed.
 * Re-add programmatic corridors once the indexed-page count recovers.
 */
export function shouldIncludeInSitemap(
  slug: string,
  fromCurrency: string,
  toCurrency: string,
  isCountryPage?: boolean,
): boolean {
  return EDITORIAL_SLUGS.has(slug);
}

/**
 * Should a zero-quote corridor still render (200) instead of 404?
 *
 * A corridor with no live provider quotes has no comparison table — rendering
 * editorial prose alone is exactly the "thin page, no real content" shape Google
 * flags as a soft 404 (562 such pages as of the 2026-06-25 audit). The default
 * is therefore: zero quotes → 404.
 *
 * EXCEPTION: pages we deliberately keep indexed (head-terms, traffic earners,
 * sitemap-allowlisted) may have a transient empty-quote moment between scrapes;
 * 404ing them would yo-yo a page we're actively trying to get indexed. For those
 * we keep the page live and let the existing "no quotes available yet" empty
 * state show. This set is passed in by the page (it already knows the allowlists).
 */

/**
 * Should this corridor page have a noindex meta tag?
 *
 * Indexability is ALLOWLIST-GATED: a corridor is indexable only if it appears in
 * SITEMAP_CORRIDOR_SLUGS or HEAD_CORRIDOR_SLUGS — the same two sets the sitemap
 * builds from. Anything else is noindexed.
 *
 * The tier rule alone left 1,176 of 8,574 corridors indexable while the sitemap
 * listed 44, so 1,132 corridor pages emitted `index, follow` from off the
 * sitemap. That is the contradictory signal implicated in the May 8 deindex,
 * across a templated family measured at 32% shared boilerplate — the largest
 * remaining scaled-content surface on the site.
 *
 * Gating on the sitemap sets makes the contradiction structurally impossible
 * instead of something to re-fix whenever the lists drift, and it means a
 * corridor EARNS indexability by being promoted on demand evidence rather than
 * receiving it by default. Pages stay built and internally linked either way —
 * this is noindex, not removal, so nothing 404s and no link equity is dropped.
 *
 * Tier 3 and the Wave-3 demand-failure overrides still force noindex, so an
 * allowlisted corridor that loses its data does not become indexable by accident.
 */
export function shouldNoindex(
  slug: string,
  fromCurrency: string,
  toCurrency: string,
  isCountryPage?: boolean,
): boolean {
  // A ranking page is never noindexed, even if an older demand-failure list
  // named it — the live GSC pull outranks the historical judgement.
  if (RANKING_CORRIDOR_SLUGS.has(slug)) return false;
  if (WAVE3_NOINDEX_SLUGS.has(slug)) return true;
  const tier = getCorridorTier(slug, fromCurrency, toCurrency, isCountryPage);

  // Tier 3 (0-1 providers) is never indexable — a one-row comparison table reads
  // as a soft 404, which is what Google flagged ~400 of these as.
  if (tier === 3) return true;

  // Tier 1 IS indexable. Tier 1 means editorial, or 5+ providers quoting the
  // corridor — a genuinely comparative page with real data, which is the whole
  // product. Gating these on the demand allowlist took indexable corridors from
  // 1,176 to 100 and suppressed 827 pages that earn their place on data richness
  // rather than on having already been discovered. That is the chicken-and-egg
  // trap this file's own HEAD_CORRIDOR_SLUGS comment describes: excluded for never
  // earning impressions, unable to earn impressions because Google never saw them.
  if (tier === 1) return false;

  // Tier 2 (2-4 providers) is thinner: indexable only once it shows demand, via
  // the sitemap allowlist or the head-term list.
  return !(SITEMAP_CORRIDOR_SLUGS.has(slug) || HEAD_CORRIDOR_SLUGS.has(slug));
}
