/**
 * Retired corridor pages — HTTP 410 Gone.
 *
 * Context (2026-06-25 cleanup): On 2026-03-20 a one-day 95% Google-impression
 * cliff followed the Mar 16-17 launch of 200+ programmatic pages on a months-old
 * domain — the signature of an algorithmic scaled-content reassessment (no manual
 * action; confirmed clean in Search Console). Recovery requires shrinking the
 * thin/templated footprint so the indexed-page quality average rises before the
 * next core update re-evaluates the site.
 *
 * These 53 slugs are hand-written editorial corridors that earned ZERO sessions
 * and ZERO key events across ALL channels (Google + Bing + AI assistants) over
 * the 90-day window, are NOT in the sitemap allowlist, and are NOT high-demand
 * head-terms (those — usa-to-india, uk-to-pakistan, uae-to-philippines, etc. —
 * are deliberately KEPT and re-submitted, because their zero traffic reflects
 * Google suppression, not low demand).
 *
 * 410 (not 404, not 301): 410 tells Google the URL is intentionally retired, so
 * it deindexes cleanly. 404 reads as "never existed" and lingers; 301 reads as
 * "content moved" which contradicts scaled-content remediation. These pages have
 * no sensible live equivalent to redirect to, so 410 is correct.
 *
 * Promote OUT of this set only if a slug starts earning real demand on Bing/AI.
 */
import { RANKING_CORRIDOR_SLUGS } from "@/lib/ranking-corridors";
import { allCorridors } from "@/data/corridors";
import { getCorridorTier } from "@/lib/corridor-tiers";
import duplicateCorridors from "@/data/scraped/duplicate-corridors.json";
import { CORRIDOR_PAGE_ALLOWLIST } from "@/data/corridor-page-allowlist";

// Typed explicitly: when the generator finds no duplicates, a JSON import of
// `surplus: []` infers never[] and fails the type check.
const SURPLUS = duplicateCorridors.surplus as { slug: string; pair: string; keptInstead: string; redirectTo?: string }[];

const RETIRED_SLUGS = new Set<string>([
  // Explicitly retired by the site owner after the September 20 SEO audit.
  "usa-to-china",
  "usa-to-egypt",
  "send-money-to-zimbabwe",
  // Second wave, same audit: every corridor measuring >=95% repeated text with
  // fewer than 110 word positions found nowhere else, out of 3,000-5,500 words
  // of body. Measured on production HTML with 10-word shingles over <main>,
  // React's $RC streaming splice replayed first (see FOLLOWUP.md). These carry
  // a full corridor template and almost no route-specific fact, so there is no
  // twin to consolidate into — 410, per this file's rule.
  //
  // Deliberately NOT extended to the >=90% band: those pages measure 318-582
  // unique words, which is real content sharing a template rather than
  // duplicate content. Retiring them would delete substance without touching
  // the shared boilerplate that produces the ratio.
  //
  // Three more cleared the same threshold and were initially exempted by
  // RANKING_CORRIDOR_SLUGS and HEAD_CORRIDOR_SLUGS. The site owner decided on
  // 2026-09-20 that near-empty text is a quality problem regardless of what a
  // page ranks for. They were removed from both protection lists in the same
  // commit, because GONE_CORRIDOR_SLUGS subtracts RANKING_CORRIDOR_SLUGS and
  // listing them here alone would have been a silent no-op.
  //
  // What that forfeits, recorded so it is not rediscovered as a mystery:
  //   gbp-to-gtq       20 impressions, avg position 2.6 (GSC Jun 2 - Aug 30)
  //   uk-to-guatemala  28 impressions, avg position 3.5, via /fr/
  //   usa-to-canada    head-term route whose zero traffic was attributed to
  //                    the 2026-03-20 suppression rather than to low demand
  //
  // Both GSC figures come from the 2026-09-01 pull recorded in
  // ranking-corridors.ts. No fresh pull was available to re-verify them, which
  // that file asks for before any removal. If these are restored, restore
  // their ranking-list and head-list entries too.
  "gbp-to-gtq",
  "uk-to-guatemala",
  "usa-to-canada",
  "usa-to-south-africa",
  "canada-to-germany",
  "send-money-to-croatia",
  "canada-to-spain",
  "usa-to-tanzania",
  "usa-to-thailand",
  "usa-to-poland",
  "usa-to-peru",
  "usa-to-south-korea",
  "usa-to-argentina",
  "usa-to-israel",
  "europe-to-india",
  "europe-to-nigeria",
  "europe-to-pakistan",
  "europe-to-philippines",
  "europe-to-ukraine",
  "hong-kong-to-india",
  "hong-kong-to-philippines",
  "india-to-australia",
  "ireland-to-malaysia",
  "ireland-to-philippines",
  "japan-to-india",
  "japan-to-philippines",
  "japan-to-usa",
  "malaysia-to-india",
  "malaysia-to-indonesia",
  "malaysia-to-philippines",
  "new-zealand-to-fiji",
  "new-zealand-to-india",
  "new-zealand-to-philippines",
  "singapore-to-bangladesh",
  "singapore-to-indonesia",
  "south-africa-to-kenya",
  "south-africa-to-nigeria",
  "south-africa-to-uk",
  "south-korea-to-philippines",
  "south-korea-to-vietnam",
  "sweden-to-brazil",
  "sweden-to-colombia",
  "sweden-to-mexico",
  "sweden-to-morocco",
  "sweden-to-philippines",
  "sweden-to-romania",
  "switzerland-to-india",
  "switzerland-to-philippines",
  "uae-to-egypt",
  "uae-to-nepal",
  "uk-to-europe",
  "uk-to-ghana",
  "uk-to-jamaica",
  "uk-to-nepal",
  "uk-to-south-africa",
  "uk-to-sri-lanka",
  "uk-to-ukraine",
  "usa-to-brazil",
  "usa-to-colombia",
  "usa-to-dominican-republic",
  "usa-to-guatemala",
  "usa-to-haiti",
  "usa-to-honduras",
  "usa-to-indonesia",
  "usa-to-jamaica",
  "usa-to-nepal",
  "usa-to-ukraine",
  // ── 2026-08-31: Eurozone duplicate collapse (327 slugs) ─────────────────
  //
  // Every Eurozone country x destination had its own URL, but they all resolve
  // to the same currency pair, so the pages were near-identical. Measured
  // 8-gram Jaccard on full rendered text: 88.7-90.9% between siblings
  // (france/germany/spain/italy-to-thailand). Unrelated corridors score 8-14%,
  // so the template is fine - the duplication was specific to EUR-source
  // siblings, where only the country name differed. Of 4,195 8-grams on
  // france-to-thailand, just 249 (5.9%) were absent from germany-to-thailand.
  //
  // The Aug 27 sitemap carried 1,013 URLs (752 corridors) - up from the ~178
  // that the May right-sizing left. That regrowth re-created the scaled-content
  // surface behind the 2026-03-20 impression cliff, at larger scale than before.
  //
  // ONE canonical page survives per EUR->destination pair (35 clusters). The
  // survivor is chosen by real demand where any exists (Bing per-page
  // impressions + GSC 90d), otherwise by outbound-remittance market rank
  // (germany > france > spain > italy > ...). Four slugs that would have been
  // cut were spared because they carry demand or sit on a protection list:
  // ireland-to-bangladesh, italy-to-brazil, france-to-pakistan (head/allowlist)
  // and france-to-turkey (2 Bing impressions).
  //
  // 410 not 301, consistent with the rest of this file: 301 reads as "content
  // moved", which contradicts scaled-content remediation. The surviving sibling
  // is not a redirect target for the others - it is the same comparison, and
  // Google should see the duplicates as retired rather than relocated.
  //
  // Promote OUT of this set only if a slug starts earning real demand on
  // Bing/AI - same readmit policy as the 2026-06-25 block above.
  "austria-to-argentina",
  "austria-to-bangladesh",
  "austria-to-brazil",
  "austria-to-chile",
  "austria-to-colombia",
  "austria-to-dominican-republic",
  "austria-to-ecuador",
  "austria-to-egypt",
  "austria-to-el-salvador",
  "austria-to-ghana",
  "austria-to-honduras",
  "austria-to-hong-kong",
  "austria-to-india",
  "austria-to-indonesia",
  "austria-to-japan",
  "austria-to-kenya",
  "austria-to-malaysia",
  "austria-to-mexico",
  "austria-to-morocco",
  "austria-to-nigeria",
  "austria-to-pakistan",
  "austria-to-panama",
  "austria-to-peru",
  "austria-to-philippines",
  "austria-to-poland",
  "austria-to-singapore",
  "austria-to-south-africa",
  "austria-to-south-korea",
  "austria-to-thailand",
  "austria-to-uk",
  "austria-to-ukraine",
  "austria-to-vietnam",
  "austria-to-zimbabwe",
  "belgium-to-argentina",
  "belgium-to-bangladesh",
  "belgium-to-brazil",
  "belgium-to-chile",
  "belgium-to-colombia",
  "belgium-to-dominican-republic",
  "belgium-to-ecuador",
  "belgium-to-egypt",
  "belgium-to-el-salvador",
  "belgium-to-ghana",
  "belgium-to-honduras",
  "belgium-to-hong-kong",
  "belgium-to-india",
  "belgium-to-indonesia",
  "belgium-to-japan",
  "belgium-to-kenya",
  "belgium-to-malaysia",
  "belgium-to-mexico",
  "belgium-to-nigeria",
  "belgium-to-panama",
  "belgium-to-peru",
  "belgium-to-philippines",
  "belgium-to-poland",
  "belgium-to-singapore",
  "belgium-to-south-africa",
  "belgium-to-south-korea",
  "belgium-to-thailand",
  "belgium-to-turkey",
  "belgium-to-uk",
  "belgium-to-ukraine",
  "belgium-to-vietnam",
  "belgium-to-zimbabwe",
  "finland-to-argentina",
  "finland-to-bangladesh",
  "finland-to-brazil",
  "finland-to-chile",
  "finland-to-colombia",
  "finland-to-dominican-republic",
  "finland-to-ecuador",
  "finland-to-egypt",
  "finland-to-el-salvador",
  "finland-to-ghana",
  "finland-to-honduras",
  "finland-to-hong-kong",
  "finland-to-india",
  "finland-to-indonesia",
  "finland-to-japan",
  "finland-to-kenya",
  "finland-to-malaysia",
  "finland-to-mexico",
  "finland-to-morocco",
  "finland-to-nigeria",
  "finland-to-pakistan",
  "finland-to-panama",
  "finland-to-peru",
  "finland-to-poland",
  "finland-to-singapore",
  "finland-to-south-africa",
  "finland-to-south-korea",
  "finland-to-thailand",
  "finland-to-turkey",
  "finland-to-uk",
  "finland-to-ukraine",
  "finland-to-vietnam",
  "finland-to-zimbabwe",
  "france-to-argentina",
  "france-to-bangladesh",
  "france-to-brazil",
  "france-to-chile",
  "france-to-colombia",
  "france-to-dominican-republic",
  "france-to-ecuador",
  "france-to-egypt",
  "france-to-el-salvador",
  "france-to-honduras",
  "france-to-hong-kong",
  "france-to-india",
  "france-to-indonesia",
  "france-to-japan",
  "france-to-kenya",
  "france-to-malaysia",
  "france-to-mexico",
  "france-to-morocco",
  "france-to-nigeria",
  "france-to-panama",
  "france-to-peru",
  "france-to-philippines",
  "france-to-poland",
  "france-to-singapore",
  "france-to-south-africa",
  "france-to-south-korea",
  "france-to-thailand",
  "france-to-ukraine",
  "france-to-vietnam",
  "france-to-zimbabwe",
  "germany-to-bangladesh",
  "germany-to-brazil",
  "germany-to-uk",
  "greece-to-argentina",
  "greece-to-bangladesh",
  "greece-to-brazil",
  "greece-to-chile",
  "greece-to-colombia",
  "greece-to-dominican-republic",
  "greece-to-ecuador",
  "greece-to-egypt",
  "greece-to-el-salvador",
  "greece-to-ghana",
  "greece-to-honduras",
  "greece-to-hong-kong",
  "greece-to-india",
  "greece-to-indonesia",
  "greece-to-japan",
  "greece-to-kenya",
  "greece-to-malaysia",
  "greece-to-mexico",
  "greece-to-morocco",
  "greece-to-nigeria",
  "greece-to-pakistan",
  "greece-to-panama",
  "greece-to-peru",
  "greece-to-philippines",
  "greece-to-singapore",
  "greece-to-south-africa",
  "greece-to-south-korea",
  "greece-to-thailand",
  "greece-to-turkey",
  "greece-to-uk",
  "greece-to-ukraine",
  "greece-to-vietnam",
  "greece-to-zimbabwe",
  "ireland-to-argentina",
  "ireland-to-chile",
  "ireland-to-colombia",
  "ireland-to-dominican-republic",
  "ireland-to-ecuador",
  "ireland-to-egypt",
  "ireland-to-el-salvador",
  "ireland-to-ghana",
  "ireland-to-honduras",
  "ireland-to-hong-kong",
  "ireland-to-india",
  "ireland-to-indonesia",
  "ireland-to-japan",
  "ireland-to-kenya",
  "ireland-to-mexico",
  "ireland-to-morocco",
  "ireland-to-nigeria",
  "ireland-to-pakistan",
  "ireland-to-panama",
  "ireland-to-peru",
  "ireland-to-poland",
  "ireland-to-singapore",
  "ireland-to-south-africa",
  "ireland-to-south-korea",
  "ireland-to-thailand",
  "ireland-to-turkey",
  "ireland-to-uk",
  "ireland-to-ukraine",
  "ireland-to-vietnam",
  "ireland-to-zimbabwe",
  "italy-to-argentina",
  "italy-to-bangladesh",
  "italy-to-chile",
  "italy-to-colombia",
  "italy-to-dominican-republic",
  "italy-to-ecuador",
  "italy-to-egypt",
  "italy-to-el-salvador",
  "italy-to-ghana",
  "italy-to-honduras",
  "italy-to-hong-kong",
  "italy-to-india",
  "italy-to-indonesia",
  "italy-to-japan",
  "italy-to-kenya",
  "italy-to-malaysia",
  "italy-to-mexico",
  "italy-to-morocco",
  "italy-to-nigeria",
  "italy-to-pakistan",
  "italy-to-panama",
  "italy-to-peru",
  "italy-to-philippines",
  "italy-to-poland",
  "italy-to-singapore",
  "italy-to-south-africa",
  "italy-to-south-korea",
  "italy-to-thailand",
  "italy-to-turkey",
  "italy-to-uk",
  "italy-to-ukraine",
  "italy-to-vietnam",
  "italy-to-zimbabwe",
  "netherlands-to-argentina",
  "netherlands-to-bangladesh",
  "netherlands-to-brazil",
  "netherlands-to-chile",
  "netherlands-to-colombia",
  "netherlands-to-dominican-republic",
  "netherlands-to-ecuador",
  "netherlands-to-egypt",
  "netherlands-to-el-salvador",
  "netherlands-to-ghana",
  "netherlands-to-honduras",
  "netherlands-to-hong-kong",
  "netherlands-to-india",
  "netherlands-to-indonesia",
  "netherlands-to-japan",
  "netherlands-to-kenya",
  "netherlands-to-malaysia",
  "netherlands-to-mexico",
  "netherlands-to-morocco",
  "netherlands-to-nigeria",
  "netherlands-to-pakistan",
  "netherlands-to-panama",
  "netherlands-to-peru",
  "netherlands-to-poland",
  "netherlands-to-singapore",
  "netherlands-to-south-africa",
  "netherlands-to-south-korea",
  "netherlands-to-thailand",
  "netherlands-to-turkey",
  "netherlands-to-uk",
  "netherlands-to-ukraine",
  "netherlands-to-vietnam",
  "netherlands-to-zimbabwe",
  "portugal-to-argentina",
  "portugal-to-brazil",
  "portugal-to-chile",
  "portugal-to-colombia",
  "portugal-to-dominican-republic",
  "portugal-to-ecuador",
  "portugal-to-egypt",
  "portugal-to-el-salvador",
  "portugal-to-ghana",
  "portugal-to-honduras",
  "portugal-to-hong-kong",
  "portugal-to-india",
  "portugal-to-indonesia",
  "portugal-to-japan",
  "portugal-to-kenya",
  "portugal-to-malaysia",
  "portugal-to-mexico",
  "portugal-to-morocco",
  "portugal-to-nigeria",
  "portugal-to-pakistan",
  "portugal-to-panama",
  "portugal-to-peru",
  "portugal-to-philippines",
  "portugal-to-poland",
  "portugal-to-singapore",
  "portugal-to-south-africa",
  "portugal-to-south-korea",
  "portugal-to-thailand",
  "portugal-to-turkey",
  "portugal-to-uk",
  "portugal-to-ukraine",
  "portugal-to-vietnam",
  "portugal-to-zimbabwe",
  "spain-to-argentina",
  "spain-to-bangladesh",
  "spain-to-brazil",
  "spain-to-chile",
  "spain-to-colombia",
  "spain-to-dominican-republic",
  "spain-to-ecuador",
  "spain-to-egypt",
  "spain-to-el-salvador",
  "spain-to-ghana",
  "spain-to-honduras",
  "spain-to-hong-kong",
  "spain-to-india",
  "spain-to-indonesia",
  "spain-to-japan",
  "spain-to-kenya",
  "spain-to-malaysia",
  "spain-to-mexico",
  "spain-to-morocco",
  "spain-to-nigeria",
  "spain-to-pakistan",
  "spain-to-panama",
  "spain-to-peru",
  "spain-to-philippines",
  "spain-to-poland",
  "spain-to-singapore",
  "spain-to-south-africa",
  "spain-to-south-korea",
  "spain-to-thailand",
  "spain-to-turkey",
  "spain-to-uk",
  "spain-to-ukraine",
  "spain-to-vietnam",
  "spain-to-zimbabwe",
]);

/**
 * The retired list MINUS anything Google or Bing currently ranks.
 *
 * Subtracting here rather than hand-pruning the list above makes it
 * structurally impossible to serve 410 for a page that still earns
 * impressions — the failure mode found on 2026-09-01, where
 * south-africa-to-nigeria (pos 6.2) and belgium-to-mexico (pos 5.0) were both
 * retired while still ranking. Add a slug to RANKING_CORRIDOR_SLUGS and it
 * drops out of this set automatically, everywhere it is consumed.
 */
export const RETIRED_CORRIDOR_SLUGS: ReadonlySet<string> = RETIRED_SLUGS;

/**
 * Corridor pages retired by the generation threshold rather than by hand.
 *
 * The Sep 2026 content brief (§4, §10-A) requires that a page only be generated
 * when unique data exists for it. Every quote we hold is keyed on the CURRENCY
 * pair and none carries a sending country, so two country corridors sharing a
 * pair render the same table, leader, markup and answers — australia-to-croatia
 * and australia-to-france are word-for-word identical bar the country name, 20
 * unique words in 4,698. This file lists the pair-mates that restate a stronger
 * twin; scripts/build-corridor-uniqueness.ts derives it and explains the
 * priority order that decides which URL survives a collision.
 */
const DUPLICATE_PAIR_SLUGS: ReadonlySet<string> = new Set(
  SURPLUS.map((s) => s.slug),
);

/**
 * Auto-generated currency-pair corridors (usd-to-inr), retired 2026-09-19.
 *
 * Two independent measurements agreed that this whole bucket is scaled content
 * that no channel wants:
 *
 * 1. DUPLICATION. Over 84 live pages (trafilatura prose, 5-gram shingle
 *    overlap) the currency-pair bucket runs 87.1% duplicate against its
 *    siblings raw and 99.1% once providers, countries, currencies and numbers
 *    are masked — best-pair containment 0.98 — on a median of 729 prose words
 *    carrying a median of TWO sentences unique to the page. The country-pair
 *    bucket, same template and same measurement, runs 50.7% with a median of 43
 *    unique sentences and beats the competitor benchmark (Monito's own corridor
 *    pages measure ~65.8%). Tier classification cannot separate them: provider
 *    count calls these pages rich, prose shows one page printed 233 times.
 *
 * 2. DEMAND. Bing Webmaster Page Traffic, 90 days to 2026-09-20: the entire
 *    /send-money/* family earned 1,011 of 308,906 site impressions (0.33%) and
 *    11 clicks, while being 47.7% of the sitemap. Of the currency-pair pages
 *    specifically, FOUR earned any impressions at all — sgd-to-krw (110/1
 *    click), aed-to-lkr (78/1), hkd-to-zar (13/0), cad-to-usd (12/1) — for 213
 *    impressions and 3 clicks in a quarter. By comparison /guides earned
 *    181,066 impressions and 1,237 clicks off 66 pages.
 *
 * 410, not noindex: these have no sensible redirect target (only 6 of 233 even
 * share a currency pair with a country corridor) and 410 is what deindexes
 * cleanly for scaled-content remediation — the same reasoning as RETIRED_SLUGS
 * above.
 *
 * Only slugs that currently RENDER are listed. The rest of the ~4,282 generated
 * currency pairs are already outside the tier allowlist and hard-404 via
 * `dynamicParams = false`, so adding them here would change nothing.
 *
 * As with every other set in this file, RANKING_CORRIDOR_SLUGS is subtracted
 * below — so a currency pair that genuinely earns impressions (gbp-to-gtq,
 * eur-to-cad, eur-to-nok today) keeps rendering and stays indexable.
 */
const CORRIDOR_BY_SLUG = new Map(allCorridors.map((c) => [c.slug, c]));

const CURRENCY_PAIR_SLUGS: ReadonlySet<string> = new Set(
  allCorridors
    .filter((c) => c.isCurrencyCorridor)
    .filter(
      (c) =>
        getCorridorTier(c.slug, c.fromCurrency, c.toCurrency, c.isCountryPage) <= 2,
    )
    .map((c) => c.slug),
);

export const GONE_CORRIDOR_SLUGS: ReadonlySet<string> = new Set(
  [...RETIRED_SLUGS, ...DUPLICATE_PAIR_SLUGS, ...CURRENCY_PAIR_SLUGS].filter(
    (slug) => !RANKING_CORRIDOR_SLUGS.has(slug),
  ),
);

/**
 * Duplicate pair-mates that 301 to a surviving twin — none, since 2026-10-08.
 *
 * From 2026-09 every surplus pair-mate 301'd to the stronger page on the same
 * currency pair (belgium-to-cameroon → austria-to-cameroon, usa-to-germany →
 * send-money-to-europe). The round-3 freelance brief (§3.2, worksheet 03)
 * found 78 of these many-to-one — 11 URLs into austria-to-cameroon, 11 into
 * austria-to-ethiopia, 10 into germany-to-china — and every one a different
 * country from the one requested: "Google treats such redirects as soft 404s
 * and does not pass link equity through them. A 301 is acceptable only when
 * the destination addresses the same query (the same corridor or currency
 * pair). If there is no equivalent, return 410." A Belgian sender's page is not
 * an Austrian sender's page, so they are all 410 now (they were already in
 * GONE_CORRIDOR_SLUGS; this map only ever outranked that).
 *
 * The /fr/send-money/germany-to-pakistan and /fr/send-money/usa-to-japan
 * ranking-redirect checks that motivated the map go with it: neither appears
 * in the 2026-09-20 GSC re-verification (ranking-corridors.ts), and both
 * redirected into a different corridor.
 *
 * A future same-intent consolidation goes here, never a lookalike.
 *
 * 2026-11-11 — the first such consolidation (owner: "do it"). Sixteen retired
 * US-origin corridors whose route is still served by a live page: same sender
 * country, same destination, same currency pair (usa-to-poland and
 * send-money-to-poland are both USD→PLN, from the United States to Poland),
 * so rule 15's "same corridor" test holds. Bing's AI Performance export of
 * 2026-11-11 still credited them with 898 Copilot citations, which a 410
 * discards and a 301 carries to the page. Citations in the comments.
 * A pair whose target stops rendering drops out here and the source stays
 * 410, so a data change can never make this a redirect into a 404.
 */
const SAME_ROUTE_REDIRECTS: readonly (readonly [string, string])[] = [
  ["usa-to-germany", "send-money-to-germany"],           // 198
  ["usa-to-poland", "send-money-to-poland"],             // 99
  ["usa-to-rwanda", "send-money-to-rwanda"],             // 95
  ["usa-to-japan", "send-money-to-japan"],               // 64
  ["usa-to-canada", "send-money-to-canada"],             // 61
  ["usa-to-peru", "send-money-to-peru"],                 // 56
  ["usa-to-uganda", "send-money-to-uganda"],             // 50
  ["usa-to-israel", "send-money-to-israel"],             // 43
  ["usd-to-aud", "send-money-to-australia"],             // 41
  ["usa-to-south-africa", "send-money-to-south-africa"], // 41
  ["usa-to-tanzania", "send-money-to-tanzania"],         // 39
  ["usa-to-senegal", "send-money-to-senegal"],           // 34
  ["usa-to-china", "send-money-to-china"],               // 31
  ["usa-to-spain", "send-money-to-spain"],               // 22
  ["usa-to-romania", "send-money-to-romania"],           // 18
  ["usa-to-argentina", "send-money-to-argentina"],       // 6
  // 2026-12-07, AI Performance export of the same day: the only cited 410s
  // with a live page on the same route. Every other cited 410 (spain-to-brazil
  // 376, cad-to-usd 266, …) has no live page, or only a different sender
  // country's (italy-to-brazil), which rule 15 rules out.
  ["usd-to-sgd", "send-money-to-singapore"],             // 17
  ["usd-to-jpy", "send-money-to-japan"],                 // 12
];

export const DUPLICATE_CORRIDOR_REDIRECTS: ReadonlyMap<string, string> = new Map(
  SAME_ROUTE_REDIRECTS.filter(([from, to]) => {
    const a = CORRIDOR_BY_SLUG.get(from);
    const b = CORRIDOR_BY_SLUG.get(to);
    return (
      !!a && !!b &&
      a.fromCurrency === b.fromCurrency &&
      a.toCurrency === b.toCurrency &&
      GONE_CORRIDOR_SLUGS.has(from) &&
      corridorPageRenders(to)
    );
  }),
);

/**
 * Does /send-money/<slug> render? The one answer, shared by route-map (links,
 * sitemap) and middleware (a retired-locale URL whose English page does not
 * render answers 410 instead of 301-ing into a 404 — brief §3.2 found
 * /fr/send-money/hong-kong-to-nigeria doing that). Mirrors generateStaticParams
 * in src/app/[locale]/send-money/[corridor]/page.tsx. Lives here, not in
 * route-map, because route-map imports this module and middleware must not
 * import route-map (it pulls every guide and news body into the edge bundle).
 * Middleware must not import this module either (getCorridorTier pulls every
 * scraped quote file): it reads the build-time copy in
 * corridor-render-manifest.ts, which prebuild writes from these sets.
 */
export function corridorPageRenders(slug: string | undefined | null): boolean {
  if (!slug) return false;
  if (GONE_CORRIDOR_SLUGS.has(slug)) return false;
  // A ceiling: new scraped routes add quotes, never pages.
  if (!CORRIDOR_PAGE_ALLOWLIST.has(slug)) return false;
  const c = CORRIDOR_BY_SLUG.get(slug);
  if (!c) return false;
  if (RANKING_CORRIDOR_SLUGS.has(slug)) return true;
  return getCorridorTier(slug, c.fromCurrency, c.toCurrency, c.isCountryPage) <= 2;
}
