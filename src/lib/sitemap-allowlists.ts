/**
 * Sitemap allowlists — gating which URLs are submitted to Google.
 *
 * 2026-05-25 RIGHT-SIZING: cut from ~254 to ~146 URLs based on cross-referencing
 * Bing Webmaster Tools Page Traffic Report against GSC 90d data. Pages with 0
 * Bing impressions AND 0 GSC impressions removed; pages earning ≥5 Bing
 * impressions added regardless of GSC visibility.
 *
 * Why Bing-gated:
 *   - Site is winning on Bing/ChatGPT/DDG/Yahoo; Google is the failing channel
 *     ([[project_google_only_underperformance_may25]]). Gating Google sitemap
 *     submission on GSC impressions creates a doom loop — pages can't be
 *     discovered if they're not on the sitemap, and Google never tries them.
 *   - Bing's view of the site (29k impr) is ~24x larger than Google's (1.2k impr)
 *     post-deindex, so Bing is the better authority on "which URLs deserve to rank".
 *
 * Safety rails applied:
 *   - All 8 deep-content corridors in src/data/corridor-deep-content.ts kept
 *     even if currently 0 traffic (recently shipped editorial work).
 *   - Head-term editorial guides kept even if currently 0 traffic (e.g.
 *     send-money-to-india-guide) — they're authoritative content; their
 *     0-impression status reflects Google's collapsed view, not page quality.
 *
 * Regenerate via: cross-reference fresh Bing CSV + GSC pull, run
 * /tmp/safer_plan.js as the template.
 *
 * Pages outside this allowlist stay live and crawlable via internal links;
 * they just aren't actively submitted. Deadweight corridors are noindex'd
 * via WAVE3_NOINDEX_SLUGS in src/lib/corridor-tiers.ts (defense in depth).
 */

export const SITEMAP_CORRIDOR_SLUGS = new Set<string>([
  // ── Deep-content corridors (corridor-deep-content.ts) — always kept ──
  "china-to-australia",
  "china-to-canada",
  "china-to-uk",
  "china-to-usa",
  "denmark-to-colombia",  // deep content + currently 0 Bing (recently shipped)
  "denmark-to-france",
  "denmark-to-malaysia",
  "ireland-to-bangladesh",
  // ── Head-term remittance corridors (always submitted) ──
  "uk-to-bangladesh",
  // ── Bing-validated (≥5 Bing impr in May 26 BWT export) ──
  "usd-to-egp",              // 30i 2c
  "usa-to-tanzania",         // 18i 0c
  "send-money-to-cameroon",  // 9i 1c
  "send-money-to-egypt",     // 9i 0c
  "bahrain-to-india",        // 5i 1c
  "send-money-to-bangladesh", // 5i 0c
  // ── Existing kept entries with prior GSC signal ──
  "australia-to-china",  // had prior signal; deep China cluster cross-link target
  "canada-to-philippines",
  "send-money-to-morocco",
  "send-money-to-spain",
  // ── Added 2026-08-19 — demand-evidenced corridors that were emitting `index, follow` while off
  //    the sitemap. Corridor indexability is now allowlist-gated (see
  //    corridor-tiers.shouldNoindex), so listing these is what keeps live
  //    earners indexed; everything unlisted is noindexed rather than
  //    contradicting the sitemap. Evidence: 90d Google traffic to Jul 3, or
  //    Bing impressions/clicks in the May 26 BWT export. ──
  "usa-to-nigeria",
  "usa-to-europe",
  "usa-to-kenya",
  "saudi-arabia-to-bangladesh",
  "saudi-arabia-to-egypt",
  "europe-to-pakistan",
  "usa-to-ghana",
  "australia-to-uk",
  "usa-to-vietnam",
  "usa-to-ethiopia",
  "japan-to-india",
  "hong-kong-to-philippines",
  "uk-to-nepal",
  "usa-to-sri-lanka",
  "usa-to-thailand",
  "usa-to-peru",
  "usa-to-south-africa",
  "usa-to-poland",
  "usa-to-israel",
  "usa-to-uae",
  "usa-to-south-korea",
  "usa-to-argentina",
  "canada-to-germany",
  "canada-to-spain",
  "uk-to-vietnam",
  "uk-to-china",
  "uk-to-mexico",
  "uk-to-egypt",
  "uk-to-france",
  "uk-to-zimbabwe",
  "germany-to-china",
  "germany-to-turkey",
  "france-to-pakistan",
  "france-to-uk",
  "italy-to-brazil",
  "portugal-to-bangladesh",
  "australia-to-france",
  "australia-to-zimbabwe",
  "gbp-to-cad",
  "eur-to-usd",
  "eur-to-gbp",
  "aud-to-zar",
  "send-money-to-pakistan",
  "send-money-to-vietnam",
  "send-money-to-thailand",
  "send-money-to-china",
  "send-money-to-japan",
  "send-money-to-guatemala",
  "send-money-to-dominican-republic",
  "send-money-to-nigeria",
  "send-money-to-ethiopia",
  "send-money-to-uganda",
  "send-money-to-fiji",
  "send-money-to-taiwan",
  "send-money-to-rwanda",
  "send-money-to-europe",
  "send-money-to-germany",
  "send-money-to-paraguay",
  "send-money-to-kazakhstan",
  "send-money-to-uzbekistan",
]); // 79 URLs

export const SITEMAP_GUIDE_SLUGS = new Set<string>([
  // ── Authoritative head-term guides (always submitted regardless of current impr) ──
  "best-money-transfer-apps",
  "fastest-way-to-send-money-internationally", // speed/instant cluster — Bing "best send money apps" 5751i pos3, no prior speed-angle page
  "best-money-transfer-services",
  "business-international-payments-guide",
  "iban-numbers-explained",
  "money-transfer-safety-guide",
  "multi-currency-accounts-exchange-rates",
  "swift-codes-explained",
  "us-dollar-forecast-2026",
  "pakistan-rupee-forecast-2026",
  "euro-forecast-2026",
  "send-money-to-india-guide",
  "send-money-to-pakistan-guide",
  "send-money-to-philippines-guide",
  "send-money-to-mexico-guide",
  "send-money-to-bangladesh-guide",
  "send-money-to-nigeria-guide",
  "send-money-to-south-africa-guide",
  "send-money-to-india-cash-pickup-ria",
  "send-money-uk-to-india-guide",
  "wire-transfer-guide",
  "global-remittance-trends-2026",
  // ── Bing-validated (≥5 Bing impr) ──
  "money-transfer-limits-by-provider-country", // 999i 19c
  "revolut-foreign-transaction-fees-2026",     // 615i 27c
  "revolut-us-banking-license-2026",           // 251i 6c
  "send-money-to-china-guide",                 // 185i 11c
  "how-to-send-money-abroad",                  // 83i 3c
  "wise-vs-remitly-comparison",                // 50i 3c
  "exchange-rate-markup-explained",            // 34i 4c
  "send-money-to-jamaica-guide",               // 20i 1c
  "hidden-fees-international-transfers",       // 17i 2c
  "multi-currency-account-wars-2026",          // 16i 0c
  "cheapest-way-to-send-money-internationally", // 15i 0c
  "send-money-to-ethiopia-guide",              // 14i 0c
  "send-money-to-kenya-guide",                 // 12i 0c
  "send-money-uae-to-india-guide",             // 10i 1c
  "send-money-canada-to-india-guide",          // 9i 2c
  "how-to-send-money-from-china",              // 7i 1c
  "send-money-to-sri-lanka-guide",             // 6i 0c
  "send-money-to-poland-guide",                // 6i 1c
  "send-money-uae-to-pakistan-guide",          // 5i 1c
  "xe-tax-season-cross-border-money-2026",     // 5i 0c
  "send-money-to-nepal-guide",                 // 5i 0c
  // ── Manually added (new content, not yet impression-validated) ──
  "how-to-buy-spacex-nvidia-stock-using-revolut", // new guide, Revolut investing angle
  "how-to-pay-international-freelancers-contractors", // B2B freelancer-payment cluster, neutral cost-math angle
  "authorization-vs-settlement-stablecoins", // settlement-mechanics angle, distinct from stablecoin-vs-wire cost guide
  // Added 2026-09-07 on AI-citation evidence rather than Bing impressions, so
  // it is not a demand-gated entry and should not be read as one. The Sep 7
  // benchmark tested 12 safety prompts and found us cited on 2 (17%), against
  // 76% on corridor questions — the gap is that the site published nothing on
  // the subject. Re-check against Bing/GSC once it has 90 days of history and
  // prune it like any other page if the demand never materialises.
  "sent-money-to-the-wrong-person",
  // Added 2026-09-07. Comparison is our strongest AI topic (64%) and a four-way
  // cost question cannot be answered from any provider's own site. Figures are
  // rendered live via {{FOUR_WAY_COST_TABLE}}, not typed in. Same caveat as
  // above: admitted on AI-citation evidence, not Bing impressions.
  "wise-vs-remitly-vs-xoom-vs-xe",
  // Added 2026-09-07. Named top ChatGPT banking prompt; business prompts scored
  // 25% on the Sep 7 benchmark. Distinct intent from the existing
  // pay-international-freelancers guide (receiving, not paying). Same caveat:
  // AI-citation evidence, not Bing impressions.
  "receive-international-payments-freelancer",
  // ── Added 2026-06-22 — Jun 23 Bing Page Traffic + AI Page Stats export.
  //    Two signals: Bing organic impr AND heavy AI (Copilot/ChatGPT) citation.
  //    All exist in the merged blogPosts set and serve index:follow (en). The
  //    AI-citation counts (cites) are why these matter despite thin Bing impr —
  //    they're the pages AI engines actually ground answers on. ──
  "send-money-to-india-from-usa-guide",   // 47i Bing / 5,395 AI cites — top stranded
  "send-money-to-colombia-guide",         // 4,241 AI cites
  "business-money-transfers-provider-review", // 4,204 AI cites
  "how-to-pay-international-suppliers",    // 3,340 AI cites
  "send-money-to-kenya-from-usa-guide",   // 3,069 AI cites
  "send-money-to-brazil-guide",           // 13i Bing / 1,661 AI cites
  "stablecoin-international-transfers-guide", // 1,525 AI cites
  "invoicing-international-clients-multiple-currencies", // 910 AI cites
  "best-money-transfer-apps-large-transfers", // 673 AI cites
  "gbp-forecast-2026",                    // 35i Bing
  "send-money-to-south-korea-guide",      // 9i Bing / AI cites
  // ── Added 2026-07-01 — 8 new articles targeting Bing keyword gaps + high-volume clusters ──
  "best-apps-send-money-uk-to-nigeria-2026",            // UK→NG: Lemfi-first July 2026 ranking
  "b2b-international-payments-guide",                   // $58.9T B2B market cluster, Wise Business/Airwallex
  "are-wire-transfers-safe",                            // safety/scam cluster; absorbed how-to-avoid-wire-transfer-scams 2026-11-16
  "send-money-australia-to-india",                      // AU→IN corridor, AUSTRAC, PayID, Instarem angle
  "average-remittance-fees-2026",                       // World Bank data report, 6.49% global avg
  "send-money-to-nigeria-from-usa-uk-canada-australia", // multi-origin NG hub, side-by-side table
  "bank-wire-transfer-fees-2026",                       // Bing 638i: Chase $50 vs Wise cost tables
  "ofx-review-2026",                                    // Bing 15.9K OFX keyword gap, independent review
  // ── Added 2026-08-19 — guides with Bing demand that sat off the sitemap while indexable. Guides
  //    now carry a thin-page guard gating indexability on this list. ──
  "send-money-to-egypt-guide",
  "eu-instant-payments-2026",
  "send-money-uk-to-nigeria-guide",
  "send-money-to-vietnam-guide",
  "send-money-to-turkey-guide",
  "stablecoin-vs-wire-transfer-comparison",
  "send-money-to-spain-guide",
  "send-money-to-uk-guide",
  "send-money-to-australia-guide",
  // ── Added 2026-08-19 — the large-transfer guide. No historical traffic, promoted on forward-looking
  //    merit: it is the landing page for the TorFX / Currencies Direct
  //    partnership (both are large-transfer brokers, paid per lead over 2k),
  //    and BWT reports 'how to send money internationally' at 33.8K impressions
  //    on a RISING trend. Revisit against the next Bing export ──
  "how-to-send-large-amounts-internationally",
]); // 64 URLs

export const SITEMAP_IBAN_SLUGS = new Set<string>([
  // Head-term IBAN destinations (always submitted)
  "germany",
  "france",
  "spain",
  "ireland",
  "portugal",
  "netherlands",
  "belgium",
  "austria",
  "luxembourg",
  "switzerland",
  "italy",          // 723i 22c Bing
  "saudi-arabia",   // 227i 1c Bing
  "qatar",          // 101i 0c Bing
  "united-arab-emirates",
  "kuwait",         // 7i 1c Bing
  "egypt",
  "brazil",
  "pakistan",
  "turkey",
  "poland",
  "romania",
  "norway",
  "denmark",
  "sweden",
  "finland",
  "greece",
  "cyprus",
  "croatia",
  "hungary",
  "israel",
  "georgia",
  // Added 2026-06-22 — 15i Bing (Jun 23 export); already in INDEXED_IBAN_SLUGS.
  "czechia",
  // ── Added 2026-08-19 — UK IBAN — was in INDEXED_IBAN_SLUGS but never submitted, and IBAN_SLUGS now
  //    derives from this set. UK is the site's largest market ──
  "uk",
]); // 32 URLs (was 37)

export const SITEMAP_COMPARISON_SLUGS = new Set<string>([
  // Editorial head-pair comparisons — always submitted
  "wise-vs-remitly",
  "wise-vs-paypal",
  "wise-vs-revolut",
  "lloyds-vs-nationwide",
  "western-union-vs-moneygram",  // canonical target; moneygram-vs-western-union (68i Bing) 301s here via middleware getCompareCanonicalSlug — submit the 200, not the redirect
  "remitly-vs-western-union",    // 10i Bing
  "paypal-vs-revolut",           // 11i Bing
  "moneygram-vs-taptap-send",
  "moneygram-vs-xoom",
  "ofx-vs-moneygram",
  "ofx-vs-xe",
  "ofx-vs-xoom",
  "paypal-vs-moneygram",
  "paypal-vs-xoom",
  "remitly-vs-moneygram",
  "remitly-vs-taptap-send",
  "western-union-vs-bank-of-america",
  "wise-vs-taptap-send",
  // ── Added 2026-06-21 — Bing click-earners that were live-noindexed because
  // the allowlist drifted (they sat only in compare-canonical GSC_WINNING_SLUGS,
  // which grants canonical direction but NOT indexability). Slugs here are the
  // CANONICAL form (getCompareCanonicalSlug) so the noindex actually lifts:
  //   revolut-vs-hsbc        (3i/1c Bing) — canonical = itself (GSC winner)
  //   hsbc-vs-paypal         (2i/1c Bing) — canonical of paypal-vs-hsbc (alphabetical)
  //   chase-vs-wells-fargo   (2i/1c Bing) — canonical = itself (alphabetical)
  "revolut-vs-hsbc",
  "hsbc-vs-paypal",
  "chase-vs-wells-fargo",
  // ── Added 2026-06-22 — Jun 23 Bing + AI Page Stats export. Allowlisting
  //    these also lifts the thin-page noindex (compare/[slug] gates indexability
  //    on SITEMAP_COMPARISON_SLUGS). Both are canonical form. ──
  "remitly-vs-xoom", // 11i Bing
  "remitly-vs-xe",   // 1,582 AI cites
  // ── Added 2026-08-19 — pages that were EARNING Google traffic in the 90d to
  //    Jul 3 while sitting off the sitemap. They were indexable only via the
  //    EDITORIAL_COMPARE_SLUGS disjunct in compare/[slug], which has now been
  //    removed; without listing them here that fix would have noindexed live
  //    earners. Listing resolves the sitemap/robots contradiction in the
  //    direction the traffic data supports. All are canonical form (each is in
  //    EDITORIAL_COMPARE_SLUGS, so getCompareCanonicalSlug returns itself). ──
  "wise-vs-western-union",
  "wise-vs-xe",
  "wise-vs-westpac",
  "chase-vs-hsbc",
  // "moneygram-vs-wise" — 301s to wise-vs-moneygram since 2026-10-09 (twin, rule 15)
  "moneygram-vs-worldremit",
  "remitly-vs-worldremit",
  "wise-vs-worldremit",
  "remitly-vs-paypal",
]); // 32 URLs

export const SITEMAP_PROVIDER_SLUGS = new Set<string>([
  // ── Original editorial provider reviews ──
  "ace-money-transfer",
  "moneygram",
  "paypal",
  "revolut",
  "xe",
  "xoom",
  // ── Added 2026-05-25 — major Bing impression earners that were missing ──
  "remitly",       // 6101i 11c Bing — biggest miss
  "taptap-send",   // 382i 5c
  "wise",          // 202i 1c
  "worldremit",    // 169i 0c
  "ofx",           // 71i 1c
  "western-union", // 22i 1c
  // ── Added 2026-06-22 — Bing Page Traffic export (Jun 23). Has provider
  //    entry + editorial review, serves index:follow. ──
  "instarem",      // 144i 3c Bing
  // ── Added 2026-08-19 — provider reviews that were indexable but unsubmitted. All four have full
  //    editorial reviews in provider-reviews.ts, so they are the opposite of
  //    thin, and companies/[slug] now gates indexability on this set rather
  //    than on review existence alone. torfx especially: live affiliate
  //    partner, 4.9 Trustpilot from 10,033 reviews ──
  "torfx",
  "regencyfx",
  "lemfi",
  // unplex retired 2026-09-04 (410) — see src/lib/gone-companies.ts
]); // 12 URLs (was 6)

export const SITEMAP_NEWS_SLUGS = new Set<string>([
  "central-bank-super-week-march-2026",
  "china-digital-yuan-interest-bearing-cbdc",
  "embedded-finance-regulation-tightening-2026",
  "revolut-files-us-bank-charter-2026",
  "stablecoins-cross-border-payments-2026",
  "us-remittance-excise-tax-takes-effect-2026",
  // ── Added 2026-06-22 — Bing Page Traffic export (Jun 23) Bing earners
  //    missing from sitemap. All serve index:follow (en). ──
  "wise-nasdaq-dual-listing-may-2026",       // 210i 13c
  "eu-instant-payments-mandatory-2026",      // 25i 1c (-mandate- 301s here since 2026-10-05)
  "fca-safeguarding-rules-money-transfer-2026", // 24i 0c
  // ── Added 2026-08-19 — news articles with Bing demand that sat off the sitemap while indexable.
  //    News now carries the same thin-page guard as guides. ──
  "fed-holds-rates-march-2026-one-cut-dot-plot",
  "swift-75-percent-payments-ten-minutes-fsb-stablecoins-thunes-2026",
  // 2026-10-05: eu-instant-payments-mandate-2026 (301), april-2026-central-bank-calendar and
  // revolut-africa-14-corridors-airtel-mtn-orange-money-2026 (410) retired — see src/lib/gone-news.ts.
  // ── Added 2026-12-07 — Instarem suspension + TapTap Send outage, sourced reporting
  //    (~2,600 words). Open to Bing from launch; Google-hidden in search-engine-routes.ts
  //    until a release batch lists it (rule 17). ──
  "instarem-suspended-taptap-send-outage-2026",
]); // 12 URLs

// The /exchange-rates/[pair] deep-dives, reduced to the two that earn.
//
// The set was widened to all 20 on 2026-06-07 to clear a "sitemap=no /
// robots=index" contradiction. That reconciliation was right, but it left 18
// substantive-yet-unvisited pages submitted, and this file's own note asked to
// "re-prune via Bing data if they stay at 0 by next review".
//
// 2026-09-20 is that review: the section was rebuilt as one hub showing every
// pair, and the 18 now 301 there. Kept on recorded demand — usd-to-brl (232
// impressions), gbp-to-eur (69). See src/lib/gone-rate-pairs.ts.
export const SITEMAP_RATE_PAIR_SLUGS = new Set<string>([
  "usd-to-brl", "gbp-to-eur",
]); // 2 URLs — the other 18 retired 2026-09-20, see gone-rate-pairs.ts

// All 22 rate-history pages had 0 Bing + 0 GSC. Removed from sitemap.
// Page route remains but is no longer actively submitted.
export const SITEMAP_RATE_HISTORY_SLUGS = new Set<string>([
  // Added 2026-09-02. The 2026-09-01 GSC audit found this URL ranking (it is a
  // RANKING_PATH in scripts/check-ranking-urls.ts), so it is the one history
  // page with demonstrated demand. It was indexable but unsubmitted — the same
  // "index:yes / sitemap:no" contradiction the May 8 deindex was traced to.
  "usd-to-hnl",
]); // 1 URL (was 22, then 0)

export const SITEMAP_SWIFT_SLUGS = new Set<string>([
  "georgia",
  // ── Added 2026-05-25 — major Bing impression earners that were missing ──
  "ghana",          // 273i 0c
  "philippines",    // 262i 0c
  "kenya",          // 238i 2c
  "united-kingdom", // 177i 1c
  "sri-lanka",      // 140i 1c
  "ireland",        // 113i 0c
  "malaysia",       // 24i 1c
  "egypt",          // 19i 0c
  "nigeria",        // 17i 3c
  "new-zealand",    // 12i 0c
  "mexico",         // 8i 0c
  "canada",         // 5i 0c
  // ── Added 2026-06-13 — flagged by SEO audit as an important indexable page
  //    missing from the sitemap. Already in INDEXED_SWIFT_SLUGS (serves no
  //    noindex) with real bank data, so submitting it is consistent. ──
  "south-korea",
  // ── Added 2026-06-22 — Bing Page Traffic export (Jun 23) surfaced 9 SWIFT
  //    pages earning ≥10 Bing impr that were missing from the sitemap. All
  //    already in INDEXED_SWIFT_SLUGS (serve index:follow), so submitting is
  //    consistent. UAE re-added to INDEXED_SWIFT_SLUGS in the same change. ──
  "south-africa",   // 260i 3c Bing
  "indonesia",      // 220i 3c
  "australia",      // 214i 2c
  "united-states",  // 209i 3c
  "brazil",         // 103i 1c
  "pakistan",       // 63i 1c
  "united-arab-emirates", // 49i 1c (re-indexed 2026-06-22)
  "thailand",       // 12i 0c
  "netherlands",    // 11i 0c
  // ── Added 2026-08-19 — core-corridor SWIFT pages that were indexable but unsubmitted.
  //    INDEXED_SWIFT_SLUGS now derives from this set, so listing is what keeps
  //    them indexed. No Bing data yet in the May export, but India, Singapore,
  //    Hong Kong and Japan are among the site's core corridors and BWT lists
  //    'swift code' at 33.8K impressions — this is the discovery loop the
  //    corridor allowlist already breaks deliberately. morocco and turkiye were
  //    left off and are now noindexed ──
  "india",
  "singapore",
  "hong-kong",
  "japan",
]); // 23 URLs (was 14)

export const SITEMAP_BUSINESS_SLUGS = new Set<string>([
  // Cleaned 2026-06-21: all four business-pages.ts slugs — small-business,
  // bulk-payments, vendor-payments, b2b-transfers — render live (verified
  // 2026-09-16: b2b-transfers is a real ~2,500-word page, not a phantom; an
  // earlier version of this comment claimed otherwise and was wrong, caught
  // when the Sep 2026 content brief named it as a backlink destination).
  // Only vendor-payments is on the sitemap; the other three are noindexed via
  // business/[slug]/page.tsx's SITEMAP_BUSINESS_SLUGS check, which is a
  // deliberate indexing decision (thin/overlapping vs. vendor-payments' demand),
  // not a statement that those pages don't exist. A page being noindexed still
  // makes it a poor backlink destination — the link's authority signal has
  // nowhere indexable to land — so vendor-payments remains the one to send
  // outreach to.
  "vendor-payments",
]); // 1 URL
