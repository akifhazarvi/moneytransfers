/**
 * Search-engine-specific indexing lists — round-3 freelance plan (2026-09-27).
 *
 * The site earns on Bing and is not indexed by Google (1 of 8,670 known URLs),
 * so the two engines get different answers:
 *
 * - BING_DEMAND_ROUTES: pages our own data shows Bing sends people to, which
 *   the 2026-09-20 duplication gate had noindexed for every engine. That gate
 *   exists to protect Google's view of the site, but a generic `robots:
 *   noindex` also removed them from Bing, which obeys it: Bing clicks fell 33%
 *   and AI-cited pages halved in the week after (Bing Webmaster Tools, Sep
 *   21–25 vs Sep 14–18). These are open to Bing and hidden from Googlebot
 *   (`googlebot: noindex`), so Google sees nothing new.
 *   Source, mechanical — minus pages already indexable, minus anything not
 *   answering 200 (retired 410s and 301s stay retired):
 *     - GA4 Bing landing pages with ≥3 sessions, Jun 29–Sep 27 2026, any family;
 *     - the IBAN and SWIFT Bing-demand allowlists (INDEXED_*_SLUGS and
 *       SITEMAP_*_SLUGS, Bing WMT ≥5 impressions) — the freelancer's priority
 *       families, and templates de-duplicated 2026-09-26;
 *     - /exchange-rates/history/usd-to-hnl, a ranking URL;
 *     - (wave 3, 2026-10-18) GA4 AI-assistant landing pages with ≥3 sessions
 *       in 90 days: the assistants ground on Bing's index.
 *   Corridor and compare allowlist entries WITHOUT recent GA4 sessions (49
 *   corridors, 17 compare pairs) were measured and left out: many are currency
 *   twins (send-money-to-spain / -germany / usa-to-europe are all USD→EUR, 80%
 *   the same page), and reopening them raised the duplicate share of 102
 *   already-indexable pages while earning next to nothing on Bing.
 *   /compare/moneygram-vs-wise is excluded as a self-canonical twin of
 *   /compare/wise-vs-moneygram.
 *   /send-money/india-to-canada and /send-money/india-to-uk (3 Bing sessions
 *   each) are excluded: as INR-origin twins they pushed india-to-usa over 30%.
 *   /swift-codes/ireland (3 Bing sessions) is excluded: its SEPA answers are
 *   near-identical to /swift-codes/france's and pushed France over 30%.
 *
 * - GOOGLE_HIDDEN_*: pages kept out of Google's index while Bing still sees
 *   them. /companies/, /compare/ and /banks/ children are the freelancer's
 *   named sections (most duplicated, ~2% of Bing clicks). The explicit list is
 *   the freelancer's ≥45%-overlap pages in other families that have no Bing
 *   demand at all — rewriting pages nobody reaches is not the priority.
 *
 * Read by seo-indexing.ts (and through it by middleware), so keep these as
 * plain arrays: no route-map or data imports, which would bloat the edge bundle.
 */

/** First wave, 2026-09-27 (sitemap lastmod BING_DEMAND_DATE). */
const BING_DEMAND_WAVE_1 = [
  // banks
  "/banks",
  // compare
  "/compare/remitly-vs-paypal",
  "/compare/remitly-vs-taptap-send",
  "/compare/wise-vs-revolut",
  "/compare/wise-vs-westpac",
  // exchange-rates
  "/exchange-rates/history/usd-to-hnl",
  // iban
  "/iban/andorra",
  "/iban/austria",
  "/iban/brazil",
  "/iban/costa-rica",
  "/iban/croatia",
  "/iban/cyprus",
  "/iban/denmark",
  "/iban/el-salvador",
  "/iban/finland",
  "/iban/georgia",
  "/iban/greece",
  "/iban/israel",
  "/iban/jordan",
  "/iban/kuwait",
  "/iban/lithuania",
  "/iban/monaco",
  "/iban/norway",
  "/iban/qatar",
  "/iban/slovakia",
  "/iban/turkey",
  "/iban/uk",
  "/iban/ukraine",
  // send-money
  "/send-money/canada-to-india",
  "/send-money/saudi-arabia-to-pakistan",
  "/send-money/send-money-to-europe",
  "/send-money/uae-to-pakistan",
  // swift-codes
  "/swift-codes/australia",
  "/swift-codes/brazil",
  "/swift-codes/canada",
  "/swift-codes/egypt",
  "/swift-codes/georgia",
  "/swift-codes/hong-kong",
  "/swift-codes/india",
  "/swift-codes/indonesia",
  "/swift-codes/japan",
  "/swift-codes/malaysia",
  "/swift-codes/morocco",
  "/swift-codes/netherlands",
  "/swift-codes/new-zealand",
  "/swift-codes/nigeria",
  "/swift-codes/pakistan",
  "/swift-codes/singapore",
  "/swift-codes/south-africa",
  "/swift-codes/south-korea",
  "/swift-codes/thailand",
  "/swift-codes/turkiye",
  "/swift-codes/united-arab-emirates",
  "/swift-codes/united-states",
];

/**
 * Second wave, 2026-10-08 — round-3 freelance brief §3.1 (worksheet 02).
 * Every URL that was noindexed for ALL engines while the brief's Bing
 * PageTraffic export shows it earning Bing impressions. Acceptance: "no URL
 * receiving Bing traffic has a general noindex directive". Google sees no
 * change (these stay `googlebot: noindex`; the freelancer's Googlebot crawl
 * already counts them non-indexable), so this is a Bing-only reopening.
 *
 * Owner decision 2026-10-08: this includes the currency twins the first wave
 * kept closed (usa-to-europe, india-to-uk, india-to-canada, swift-codes/
 * ireland) — rule 3's twin exception yields to the brief for pages with Bing
 * demand, because the duplicate measure it protected is a Google concern and
 * Google is unaffected.
 *
 * Plus the five /exchange-rates pair pages restored the same day as Bing
 * earners (gone-rate-pairs.ts).
 * Bing clicks / impressions from the brief's export in the comments.
 */
export const BING_DEMAND_WAVE_2: readonly string[] = [
  "/compare/hsbc-vs-paypal",            // 0 / 3
  // "/compare/moneygram-vs-wise" (0 / 1) — not reopened: 86.6% the same as
  // wise-vs-moneygram (round-3 QA, Oct 9), so it 301s there instead (rule 15).
  "/compare/remitly-vs-moneygram",      // 0 / 15
  "/compare/revolut-vs-hsbc",           // 1 / 6
  "/compare/wise-vs-taptap-send",       // 0 / 2
  "/companies/lemfi",                   // 0 / 27
  "/exchange-rates/aud-to-inr",         // 3 / 2,571 (was a 301 to the hub)
  "/exchange-rates/gbp-to-eur",         // 3 / 772
  "/exchange-rates/gbp-to-pkr",         // 3 / 722 (was a 301 to the hub)
  "/exchange-rates/usd-to-brl",         // 0 / 62
  "/exchange-rates/usd-to-cny",         // 2 / 52 (was a 301 to the hub)
  "/exchange-rates/usd-to-mxn",         // 1 / 25 (was a 301 to the hub)
  "/exchange-rates/usd-to-php",         // 14 / 2,397 (was a 301 to the hub)
  "/send-money/australia-to-uk",        // 0 / 14
  "/send-money/china-to-australia",     // 0 / 2
  "/send-money/china-to-uk",            // 0 / 1
  "/send-money/china-to-usa",           // 0 / 4
  "/send-money/france-to-uk",           // 0 / 1
  "/send-money/india-to-canada",        // 1 / 7
  "/send-money/india-to-uk",            // 2 / 2
  "/send-money/saudi-arabia-to-egypt",  // 0 / 11
  "/send-money/saudi-arabia-to-philippines", // 0 / 11
  "/send-money/send-money-to-colombia", // 0 / 12
  "/send-money/send-money-to-dominican-republic", // 0 / 13
  "/send-money/send-money-to-egypt",    // 0 / 12
  "/send-money/send-money-to-ethiopia", // 0 / 1
  "/send-money/send-money-to-hungary",  // 0 / 12
  "/send-money/send-money-to-indonesia", // 0 / 12
  "/send-money/send-money-to-jamaica",  // 0 / 1
  "/send-money/send-money-to-morocco",  // 0 / 24
  "/send-money/send-money-to-nigeria",  // 0 / 20
  "/send-money/send-money-to-romania",  // 0 / 12
  "/send-money/send-money-to-uk",       // 0 / 2
  "/send-money/uae-to-india",           // 1 / 56
  "/send-money/uae-to-philippines",     // 0 / 15
  "/send-money/uk-to-nigeria",          // 0 / 2
  "/send-money/usa-to-europe",          // 1 / 194
  "/send-money/usa-to-ghana",           // 2 / 1
  "/send-money/usa-to-mexico",          // 0 / 76
  "/swift-codes/ireland",               // 4 / 467
];

/**
 * Third wave, 2026-10-18 — AI-assistant referrals as demand evidence (rule 3,
 * as amended that day). ChatGPT search and Copilot ground on Bing's index, so
 * a generic noindex hides a page from the assistants too. AI-assistant
 * sessions (chatgpt.com, copilot, perplexity) fell from 61 a week in late July
 * to 3-4 by October, and these were five of the pages they had been sending
 * people to, each noindexed for every engine. Same threshold as Bing: 3+
 * sessions in 90 days (GA4, Jul 18–Oct 17 2026, CN/SG excluded). Google is
 * unaffected: they stay `googlebot: noindex`.
 * AI sessions / key events in the comments.
 */
export const BING_DEMAND_WAVE_3: readonly string[] = [
  "/send-money/saudi-arabia-to-india",  // 15 / 8
  "/send-money/send-money-to-mexico",   // 10 / 5
  "/send-money/send-money-to-turkey",   // 5 / 0
  "/send-money/send-money-to-honduras", // 3 / 3
  "/send-money/usa-to-ethiopia",        // 3 / 3
];

/**
 * Fourth wave, 2026-11-11 — every rendered page open to Bing (owner decision,
 * rule 3 as amended that day: "make sure Bing has access to everything ... at
 * all cost without impacting Google").
 *
 * Evidence: GA4 Bing sessions were 276–303 a week from Aug 24 to Sep 20, when
 * every one of these pages was indexable on Bing, and 160 in the week of
 * Nov 2–8. Before this wave, 102 of the 573 rendered content pages served a
 * generic `noindex`, which Bing obeys and which also keeps them out of the
 * Copilot and ChatGPT-search answers that ground on Bing's index. Bing Webmaster
 * Tools (AI Performance, page export of 2026-11-11) still credited 37 of them
 * with 3,143 citations while they were closed — numbers in the comments.
 *
 * Trade-off accepted knowingly: the 2026-09-27 measurement (header above)
 * found that the currency twins among these raise the duplicate share of
 * already-indexable pages. The owner chose Bing's pre-gate state over that
 * measure. Google is unaffected: googleIndexable() does not read this list,
 * so each page stays `googlebot: noindex` and out of sitemap-google.xml.
 * Left closed: /tools/fee-impact (unlaunched calculator) and every 410/301.
 */
export const BING_DEMAND_WAVE_4: readonly string[] = [
  "/alternatives/moneygram",                         // 0
  "/alternatives/paypal",                            // 0
  "/alternatives/remitly",                           // 0
  "/alternatives/revolut",                           // 0
  "/alternatives/western-union",                     // 0
  "/alternatives/wise",                              // 0
  "/alternatives/worldremit",                        // 0
  "/alternatives/xoom",                              // 0
  "/companies/paypal",                               // 0
  "/companies/regencyfx",                            // 0
  "/companies/revolut",                              // 168
  "/companies/torfx",                                // 0
  "/compare/chase-vs-hsbc",                          // 1
  "/compare/chase-vs-wells-fargo",                   // 0
  "/compare/lloyds-vs-nationwide",                   // 0
  "/compare/moneygram-vs-taptap-send",               // 57
  "/compare/moneygram-vs-worldremit",                // 0
  "/compare/ofx-vs-moneygram",                       // 0
  "/compare/paypal-vs-moneygram",                    // 15
  "/compare/paypal-vs-xoom",                         // 8
  "/compare/remitly-vs-worldremit",                  // 341
  "/compare/remitly-vs-xe",                          // 511
  "/compare/remitly-vs-xoom",                        // 481
  "/compare/western-union-vs-bank-of-america",       // 0
  "/compare/wise-vs-xe",                             // 41
  "/send-money/australia-to-china",                  // 0
  "/send-money/australia-to-france",                 // 0
  "/send-money/australia-to-india",                  // 209
  "/send-money/austria-to-cameroon",                 // 0
  "/send-money/bahrain-to-india",                    // 0
  "/send-money/canada-to-philippines",               // 0
  "/send-money/china-to-canada",                     // 4
  "/send-money/denmark-to-colombia",                 // 0
  "/send-money/denmark-to-france",                   // 0
  "/send-money/denmark-to-malaysia",                 // 0
  "/send-money/germany-to-india",                    // 105
  "/send-money/germany-to-malaysia",                 // 0
  "/send-money/germany-to-nigeria",                  // 0
  "/send-money/germany-to-ukraine",                  // 0
  "/send-money/india-to-singapore",                  // 0
  "/send-money/ireland-to-bangladesh",               // 0
  "/send-money/italy-to-brazil",                     // 0
  "/send-money/new-zealand-to-australia",            // 0
  "/send-money/new-zealand-to-uk",                   // 0
  "/send-money/norway-to-philippines",               // 0
  "/send-money/portugal-to-bangladesh",              // 0
  "/send-money/saudi-arabia-to-bangladesh",          // 0
  "/send-money/send-money-to-argentina",             // 121
  "/send-money/send-money-to-australia",             // 7
  "/send-money/send-money-to-bangladesh",            // 11
  "/send-money/send-money-to-canada",                // 20
  "/send-money/send-money-to-chile",                 // 0
  "/send-money/send-money-to-china",                 // 16
  "/send-money/send-money-to-costa-rica",            // 0
  "/send-money/send-money-to-czech-republic",        // 10
  "/send-money/send-money-to-france",                // 41
  "/send-money/send-money-to-gambia",                // 0
  "/send-money/send-money-to-georgia",               // 0
  "/send-money/send-money-to-germany",               // 100
  "/send-money/send-money-to-ghana",                 // 0
  "/send-money/send-money-to-haiti",                 // 56
  "/send-money/send-money-to-hong-kong",             // 1
  "/send-money/send-money-to-israel",                // 0
  "/send-money/send-money-to-japan",                 // 38
  "/send-money/send-money-to-kazakhstan",            // 0
  "/send-money/send-money-to-kenya",                 // 0
  "/send-money/send-money-to-madagascar",            // 0
  "/send-money/send-money-to-malaysia",              // 11
  "/send-money/send-money-to-mozambique",            // 0
  "/send-money/send-money-to-nepal",                 // 0
  "/send-money/send-money-to-new-zealand",           // 0
  "/send-money/send-money-to-paraguay",              // 0
  "/send-money/send-money-to-peru",                  // 101
  "/send-money/send-money-to-poland",                // 32
  "/send-money/send-money-to-rwanda",                // 330
  "/send-money/send-money-to-senegal",               // 0
  "/send-money/send-money-to-singapore",             // 0
  "/send-money/send-money-to-south-africa",          // 1
  "/send-money/send-money-to-south-korea",           // 0
  "/send-money/send-money-to-spain",                 // 87
  "/send-money/send-money-to-sri-lanka",             // 0
  "/send-money/send-money-to-tanzania",              // 62
  "/send-money/send-money-to-thailand",              // 0
  "/send-money/send-money-to-uganda",                // 0
  "/send-money/send-money-to-ukraine",               // 0
  "/send-money/send-money-to-uruguay",               // 0
  "/send-money/send-money-to-uzbekistan",            // 3
  "/send-money/send-money-to-vietnam",               // 0
  "/send-money/uk-to-bangladesh",                    // 8
  "/send-money/uk-to-china",                         // 0
  "/send-money/uk-to-egypt",                         // 20
  "/send-money/uk-to-france",                        // 0
  "/send-money/uk-to-kenya",                         // 7
  "/send-money/uk-to-mexico",                        // 0
  "/send-money/uk-to-zimbabwe",                      // 0
  "/send-money/usa-to-bangladesh",                   // 0
  "/send-money/usa-to-kenya",                        // 15
  "/send-money/usa-to-nigeria",                      // 0
  "/send-money/usa-to-sri-lanka",                    // 0
  "/send-money/usa-to-uae",                          // 0
  "/send-money/usa-to-uk",                           // 84
  "/send-money/usa-to-vietnam",                      // 20
];

/**
 * Pages published after wave 4. Rule 3 as amended 2026-11-11: a new rendered
 * page joins Bing by default, and Google only through a release batch (rule
 * 17). Listing it here puts it in sitemap.xml with `googlebot: noindex`;
 * googleIndexable() does not read this list.
 */
export const BING_NEW_PAGES: readonly string[] = [
  "/developers", // 2026-11-15: Data API docs, live demo, waitlist; Google: release batch 4 the same day
];

/**
 * Bing pruning test — owner "do all", 2026-12-13 (Bing readout of that day).
 *
 * BING_DEMAND_WAVE_4 opened 102 generic-noindex pages to Bing on 2026-11-11.
 * Bing crawled 86 of them by Dec 13 and showed them 11 times in four weeks,
 * while the rest of the site fell from 115 to 58 Bing clicks a week and Bing's
 * index of the site fell 2,784 → 1,152 (Oct 13 → Dec 11). The 18 thinnest
 * /companies pages (305–426 words, providers and banks we do not review) sit
 * in the same place. Bing's webmaster guidelines name thin and duplicate pages
 * as a site-level quality signal.
 *
 * The test closes half of those pages to Bing (generic noindex, out of
 * sitemap.xml; they still render, and the /companies hub still links its
 * cards) and leaves the other half open: a staged rollout that also shows
 * whether the open half earns anything. Split by a stable hash within each
 * family; kept out of it: the four substantive reviews in wave 4 (PayPal,
 * Revolut, TorFX, Regency FX), ranking-rescue corridors, Google release
 * batches, and the two pages with any Bing click since Oct 15
 * (/send-money/germany-to-india, /companies/skyremit).
 *
 * Judge on 2027-01-10: site-wide Bing clicks and impressions against the
 * Nov 16–Dec 13 trend (~70 clicks/wk, falling), and the open half's own
 * impressions. Rest of the site steadier or up → close the open half too.
 * Site down faster than the trend → reopen the closed half. Never edit the
 * lists in place; record the decision as a new entry.
 */
export const BING_PRUNE_TEST = {
  started: "2026-12-13",
  judgeOn: "2027-01-10",
  closed: [
    "/alternatives/paypal",
    "/alternatives/remitly",
    "/alternatives/western-union",
    "/alternatives/worldremit",
    "/companies/currencies-direct",
    "/companies/currencyfair",
    "/companies/deutsche-bank",
    "/companies/gme-remit",
    "/companies/mukuru",
    "/companies/panda-remit",
    "/companies/scotiabank",
    "/companies/singx",
    "/companies/united-overseas-bank",
    "/compare/chase-vs-hsbc",
    "/compare/chase-vs-wells-fargo",
    "/compare/lloyds-vs-nationwide",
    "/compare/moneygram-vs-worldremit",
    "/compare/ofx-vs-moneygram",
    "/compare/paypal-vs-moneygram",
    "/compare/remitly-vs-worldremit",
    "/send-money/australia-to-china",
    "/send-money/australia-to-france",
    "/send-money/australia-to-india",
    "/send-money/canada-to-philippines",
    "/send-money/denmark-to-malaysia",
    "/send-money/germany-to-malaysia",
    "/send-money/germany-to-ukraine",
    "/send-money/italy-to-brazil",
    "/send-money/new-zealand-to-uk",
    "/send-money/norway-to-philippines",
    "/send-money/saudi-arabia-to-bangladesh",
    "/send-money/send-money-to-australia",
    "/send-money/send-money-to-canada",
    "/send-money/send-money-to-chile",
    "/send-money/send-money-to-china",
    "/send-money/send-money-to-costa-rica",
    "/send-money/send-money-to-france",
    "/send-money/send-money-to-gambia",
    "/send-money/send-money-to-georgia",
    "/send-money/send-money-to-germany",
    "/send-money/send-money-to-ghana",
    "/send-money/send-money-to-hong-kong",
    "/send-money/send-money-to-japan",
    "/send-money/send-money-to-madagascar",
    "/send-money/send-money-to-malaysia",
    "/send-money/send-money-to-peru",
    "/send-money/send-money-to-senegal",
    "/send-money/send-money-to-singapore",
    "/send-money/send-money-to-tanzania",
    "/send-money/send-money-to-thailand",
    "/send-money/send-money-to-uzbekistan",
    "/send-money/send-money-to-vietnam",
    "/send-money/uk-to-china",
    "/send-money/uk-to-egypt",
    "/send-money/uk-to-france",
    "/send-money/uk-to-kenya",
    "/send-money/usa-to-kenya",
    "/send-money/usa-to-sri-lanka",
  ] as readonly string[],
  open: [
    "/alternatives/moneygram",
    "/alternatives/revolut",
    "/alternatives/wise",
    "/alternatives/xoom",
    "/companies/bank-of-america",
    "/companies/boss-money",
    "/companies/dahabshiil",
    "/companies/koho",
    "/companies/monese",
    "/companies/paysend",
    "/companies/sbi",
    "/companies/skrill",
    "/compare/moneygram-vs-taptap-send",
    "/compare/paypal-vs-xoom",
    "/compare/remitly-vs-xe",
    "/compare/remitly-vs-xoom",
    "/compare/western-union-vs-bank-of-america",
    "/compare/wise-vs-xe",
    "/send-money/austria-to-cameroon",
    "/send-money/bahrain-to-india",
    "/send-money/china-to-canada",
    "/send-money/denmark-to-colombia",
    "/send-money/denmark-to-france",
    "/send-money/germany-to-nigeria",
    "/send-money/india-to-singapore",
    "/send-money/ireland-to-bangladesh",
    "/send-money/new-zealand-to-australia",
    "/send-money/portugal-to-bangladesh",
    "/send-money/send-money-to-argentina",
    "/send-money/send-money-to-bangladesh",
    "/send-money/send-money-to-czech-republic",
    "/send-money/send-money-to-haiti",
    "/send-money/send-money-to-israel",
    "/send-money/send-money-to-kazakhstan",
    "/send-money/send-money-to-kenya",
    "/send-money/send-money-to-mozambique",
    "/send-money/send-money-to-nepal",
    "/send-money/send-money-to-new-zealand",
    "/send-money/send-money-to-paraguay",
    "/send-money/send-money-to-poland",
    "/send-money/send-money-to-rwanda",
    "/send-money/send-money-to-south-africa",
    "/send-money/send-money-to-south-korea",
    "/send-money/send-money-to-spain",
    "/send-money/send-money-to-sri-lanka",
    "/send-money/send-money-to-uganda",
    "/send-money/send-money-to-ukraine",
    "/send-money/send-money-to-uruguay",
    "/send-money/uk-to-bangladesh",
    "/send-money/uk-to-mexico",
    "/send-money/uk-to-zimbabwe",
    "/send-money/usa-to-bangladesh",
    "/send-money/usa-to-nigeria",
    "/send-money/usa-to-uae",
    "/send-money/usa-to-uk",
    "/send-money/usa-to-vietnam",
  ] as readonly string[],
};

/** Pages closed to Bing (and every engine) by a pruning decision; bingIndexable() reads it first. */
export const BING_CLOSED_ROUTES: ReadonlySet<string> = new Set<string>(BING_PRUNE_TEST.closed);

export const BING_DEMAND_ROUTES: ReadonlySet<string> = new Set<string>([
  ...BING_DEMAND_WAVE_1,
  ...BING_DEMAND_WAVE_2,
  ...BING_DEMAND_WAVE_3,
  ...BING_DEMAND_WAVE_4,
  ...BING_NEW_PAGES,
]);

/**
 * Google release batches — round-3 brief §3.4 (2026-10-08): pages Bing already
 * sends people to are released to Google "in batches of 10–20 URLs at
 * intervals of 7–10 days, rather than all at once, to observe GSC's response",
 * each only after it passes the QA checklist (worksheet 12).
 *
 * A route listed here is Google-eligible from the deploy that adds it:
 * googleIndexable() admits it ahead of GOOGLE_HIDDEN_*, so it loses
 * `googlebot: noindex` (meta and header), joins sitemap-google.xml, and joins
 * src/data/google-eligible-routes.json — which brings back every internal link
 * to it (rule 14). check:link-eligibility then requires 3+ in-content links to
 * it from other eligible pages, so a release cannot ship as an orphan.
 *
 * One entry per batch, never edited after release (it is the change log GSC is
 * measured against). Withdrawing a page = GOOGLE_WITHDRAWALS below.
 */
export const GOOGLE_RELEASE_BATCHES: readonly { readonly released: string; readonly routes: readonly string[] }[] = [
  {
    // Batch 1 — every Priority-1 page (Bing clicks ≥5, brief worksheet 05) that
    // passed the live QA of 2026-10-09: 200, self-canonical, no placeholder,
    // own data, dated byline, no ≥40% pair with an eligible page. Held back:
    // /banks (no date/author yet), /swift-codes/thailand (fixed a wrong-length
    // code — next batch), /compare/western-union-vs-moneygram (verdict text
    // rewritten — next batch), /compare/paypal-vs-revolut (passes QA but only
    // the /compare hub links to it in content; check:link-eligibility requires
    // 3 — next batch with contextual links). Bing clicks in the comments.
    released: "2026-10-14",
    routes: [
      "/iban/denmark",            // 30
      "/swift-codes/pakistan",    // 27
      "/swift-codes/canada",      // 22
      "/swift-codes/malaysia",    // 21
      "/iban/finland",            // 17
      "/swift-codes/united-states", // 15
      "/swift-codes/indonesia",   // 12
      "/swift-codes/australia",   // 11
      "/iban/greece",             // 11
      "/swift-codes/brazil",      // 10
      "/swift-codes/south-africa", // 9
      "/swift-codes/india",       // 8
      "/iban/norway",             // 8
      "/iban/israel",             // 7
      "/iban/brazil",             // 6
      "/iban/austria",            // 6
      "/iban/kuwait",             // 5
    ],
  },
  {
    // Batch 2 — first dated 2026-10-21 (7 days after batch 1, brief §3.4); owner
    // moved it to 2026-10-18 and batch 3 to 2026-10-25 (Google had not crawled
    // batch 1 four days on, so waiting measured nothing).
    // The four Priority-1 pages held back from batch 1, now fixed: /banks has a
    // dated byline, /swift-codes/thailand lost its wrong-length code, the
    // western-union-vs-moneygram verdict no longer contradicts its figures,
    // paypal-vs-revolut gained contextual links. Then the highest-demand
    // pages of the 2026-10-09 live QA's batch-2 list. Bing clicks in comments.
    released: "2026-10-18",
    routes: [
      "/banks",                             // 20
      "/swift-codes/thailand",              // 11
      "/compare/western-union-vs-moneygram", // 5
      "/compare/paypal-vs-revolut",         // 5
      "/iban/turkey",                       // 4
      "/swift-codes/united-arab-emirates",  // 4
      "/compare/wise-vs-revolut",           // 4
      "/compare/wise-vs-paypal",            // 4
      "/swift-codes/hong-kong",             // 4
      "/companies/taptap-send",             // 3
      "/swift-codes/new-zealand",           // 3
      "/swift-codes/japan",                 // 3
      "/banks/hsbc",                        // 3
      "/iban/qatar",                        // 3
      "/swift-codes/nigeria",               // 2
      "/iban/ukraine",                      // 2
      "/iban/croatia",                      // 2
      "/compare/wise-vs-westpac",           // 2
      "/companies/xoom",                    // 1
      "/companies/instarem",                // 1
    ],
  },
  {
    // Batch 3 — first dated 2026-10-28, then 2026-10-25; owner released it on
    // 2026-10-23. The rest of the QA batch-2 list, then its
    // batch-3 list by Bing demand. Held for a re-QA'd batch 4 after GSC shows
    // how batches 1–3 land: compare/chase-vs-revolut, compare/paypal-vs-worldremit,
    // and — no eligible guide compares them in context, so they lack the 3
    // in-content links QA item 8 asks for — compare/remitly-vs-paypal and
    // compare/paypal-vs-western-union.
    released: "2026-10-23",
    routes: [
      "/iban/cyprus",                       // 1
      "/iban/jordan",                       // 1
      "/compare/remitly-vs-western-union",  // 1
      "/iban/costa-rica",                   // 1
      "/compare/remitly-vs-taptap-send",    // 1
      "/iban/uk",                           // 0 (595 impressions)
      "/companies/worldremit",              // 0 (288)
      "/swift-codes/singapore",             // 0 (228)
      "/companies/wise",                    // 0 (132)
      "/send-money/saudi-arabia-to-pakistan", // 0 (102)
      "/iban/georgia",                      // 0 (86)
      "/swift-codes/south-korea",           // 0 (79)
      "/swift-codes/netherlands",           // 0 (69)
      "/iban/lithuania",                    // 0 (54)
      "/swift-codes/morocco",               // 0 (54)
      "/iban/slovakia",
      "/banks/chase",
      "/compare/wise-vs-worldremit",
      "/swift-codes/turkiye",
      "/banks/barclays",
    ],
  },
  {
    // Batch 4 — owner decision 2026-11-15: the Data API page must be reachable
    // site-wide (footer), which rule 14 allows only for a Google-eligible page.
    // QA (worksheet-12 items) on the build of 2026-11-15: 200; self-canonical;
    // <title> differs from the H1 and is under 70 characters; description under
    // 160; dated byline (content-dates.ts); own data (a live response from
    // generateQuotes, no placeholder); WebAPI JSON-LD; no page shares its text;
    // in-content links from 3 eligible pages (/research, /methodology,
    // /remittance-cost-index) plus the footer. Bing demand: new page, none yet.
    released: "2026-11-15",
    routes: [
      "/developers",
    ],
  },
  {
    // Batch 5 — owner decision 2026-12-07 ("release it to google too"), outside
    // the round-4 waves: a news story on a live outage loses its value by the
    // time a checkpoint would pass. QA (worksheet-12 items) on the build of
    // 2026-12-07: 200 live; self-canonical; <title> (66 chars) differs from the
    // H1; description 159; dated (published 2026-12-07); own data ({{LEADS}},
    // {{LEAD_RANK}}, {{ROTATION_RATE}} and our App Store review count); every
    // quote and figure checked against its source the same day; NewsArticle
    // JSON-LD; rule-3 duplication measured against a same-commit baseline
    // without the article; in-content links from /news and two stories'
    // "Earlier coverage". Bing demand: new page, none yet.
    released: "2026-12-07",
    routes: [
      "/news/instarem-suspended-taptap-send-outage-2026",
    ],
  },
  {
    // Batch 6 — owner decision 2026-12-07 ("yes do it"), outside the round-4
    // waves, as batch 5: a research page built on our own quote archive. QA
    // (worksheet-12 items) on the live Bing-only build of 2026-12-07: 200;
    // self-canonical; <title> (63 chars) differs from the H1; description 159;
    // dated (published 2026-12-07, data window printed in the byline); every
    // figure read from first-transfer-offers.json
    // (scripts/build-first-transfer-offers.ts), Ria's offers checked against
    // Ria's own API, Xoom's gap disclosed; Article + Dataset + FAQPage JSON-LD;
    // rule-3 duplication measured against a same-commit baseline; in-content
    // links from /research, /guides, /transfer-cost-by-amount and
    // /provider-consistency. Bing demand: new page, none yet.
    released: "2026-12-08",
    routes: [
      "/guides/are-money-transfer-promotions-worth-it",
    ],
  },
  {
    // Batch 7 — owner decision 2026-12-13 ("do ping now for google and bing",
    // with the page added to the main navigation), outside the round-4 waves,
    // as batches 5–6: a year-in-review loses its value by the time a
    // checkpoint would pass. QA (worksheet-12 items) on the live Bing-only
    // build of 2026-12-13: 200; self-canonical; <title> (52 chars) differs from
    // the H1; description 155; dated byline (content-dates.ts), data windows
    // printed beside each figure; every figure read from wrapped-2026.json
    // (scripts/build-wrapped.ts), no hidden provider named as a leader;
    // Article + Dataset JSON-LD; in-content links from /research, the homepage
    // and /provider-consistency, plus the header. Bing demand: new page, none yet.
    released: "2026-12-13",
    routes: [
      "/wrapped/2026",
    ],
  },
];

/**
 * A batch is open from the deploy that lists it. Until 2026-10-28 a batch
 * waited for the first build dated on or after `released`, so batches 2–3 went
 * out on dates written ahead of time while the freelancer had asked for a
 * pause. Round-4 brief §0.1 (2026-10-27): "Disable releases triggered by a
 * date in the code" — a page opens only after QA (worksheet 12) and a
 * change-log row (worksheet 14), so `released` is now the record of that day,
 * never a switch.
 */
export const GOOGLE_RELEASED_ROUTES: ReadonlySet<string> = new Set(
  GOOGLE_RELEASE_BATCHES.flatMap((b) => b.routes),
);

/**
 * Withdrawals from Google — round-4 brief §0.1 (2026-10-27, worksheet 02):
 * `googlebot: noindex, follow` in meta and X-Robots-Tag, out of
 * sitemap-google.xml, and still in sitemap.xml with `robots: index, follow` —
 * Bing keeps every one (bingIndexable() admits them). A withdrawal outranks a
 * release batch and the ranking-corridor exemption, and only Googlebot sees it
 * (check:ranking reads the generic robots tag, which stays `index`).
 *
 * The brief's reasoning: Google judges the site as a whole and has indexed one
 * page (the homepage) of 363 submitted, so off-topic, forecast, seasonal,
 * one-or-two-provider, short-news and near-duplicate pages pull the whole set
 * down, and none of these is indexed — withdrawing them costs nothing on Google.
 * They reopen only through the brief's waves (Section 6, worksheet 11), after
 * QA, never by date. One entry per withdrawal, never edited afterwards.
 * Bing clicks (3 months to 2026-10-27, from the brief) in the comments.
 */
export const GOOGLE_WITHDRAWALS: readonly { readonly withdrawn: string; readonly routes: readonly string[] }[] = [
  {
    withdrawn: "2026-10-28",
    routes: [
      // Group A — the October 17 specification's 49.
      // Off-topic: travel, eSIM and culture, outside money transfer.
      "/travel",
      "/travel/france",
      "/travel/india",
      "/travel/italy",
      "/travel/japan",
      "/travel/mexico",
      "/travel/saudi-arabia",
      "/travel/spain",
      "/travel/thailand",
      "/travel/turkey",
      "/travel/uae",
      "/travel/united-kingdom",
      // Crypto cash-out: a separate, higher-risk topic.
      "/cash-out",
      "/cash-out/india",
      "/cash-out/philippines",
      // Investment advice and exchange-rate forecasts with no named analyst.
      "/guides/how-to-buy-spacex-nvidia-stock-using-revolut",
      "/guides/us-dollar-forecast-2026", // 39 — watch its Bing traffic (brief §0.1)
      "/guides/euro-forecast-2026",      // 8
      "/guides/gbp-forecast-2026",
      "/guides/pakistan-rupee-forecast-2026",
      // Seasonal promotions and promo codes from spring 2026.
      "/guides/send-money-home-ramadan-eid-2026",
      "/guides/best-money-transfer-rates-eid-holi-2026",
      "/guides/ramadan-2026-money-transfer-deals-promotions",
      "/guides/money-transfer-promo-codes-referral-programs",
      // One or two providers: not a comparison. Reopen at 3+ quoting providers.
      // switzerland-to-egypt and send-money-to-algeria are ranking corridors
      // (ranking-corridors.ts) with no Google impressions in the 90 days to
      // 2026-10-26 (GSC, re-checked 2026-10-28); they keep rendering and
      // keep `robots: index` for Bing.
      "/send-money/switzerland-to-egypt",
      "/send-money/send-money-to-bolivia",
      "/send-money/send-money-to-taiwan",
      "/send-money/send-money-to-algeria",
      "/send-money/austria-to-sri-lanka",
      "/send-money/denmark-to-philippines",
      "/send-money/send-money-to-fiji",
      "/send-money/india-to-uae",
      "/send-money/aud-to-bdt",
      "/send-money/send-money-to-jordan",
      // Short news, under 600 words with no original data.
      "/news/absa-thunes-global-pay-africa-remittances",
      "/news/china-digital-yuan-interest-bearing-cbdc",
      "/news/moneyremitter-launches-deals-comparison",
      "/news/stripe-paypal-acquisition-talks-2026", // 1
      "/news/stablecoins-cross-border-payments-2026",
      "/news/us-remittance-excise-tax-takes-effect-2026",
      "/news/embedded-finance-regulation-tightening-2026",
      "/news/rwanda-launches-national-fintech-centre-2026",
      "/news/eu-instant-payments-mandatory-2026",
      // Utility pages.
      "/alternatives",
      "/for-ai",
      // One side of a ≥45% pair; the side with more Bing demand stays.
      "/exchange-rates/history/cad-to-usd", // 2 — 49% with aud-to-usd
      "/iban/bahrain",                      // 0 — 47% with /iban/kuwait
      "/swift-codes/indonesia",             // 12 — 47% with /swift-codes/malaysia (21)
      "/iban/norway",                       // 8 — 45% with /iban/denmark (30)

      // Group B — 32 of batches 2–3's 40, back to Google-only noindex.
      // Reviews, comparisons and banks: wave 2–4 conditions unmet (reviewRating,
      // test-transfer evidence, <40% pair similarity, bank data on /banks).
      "/banks",                              // 20
      "/banks/hsbc",                         // 3
      "/banks/chase",
      "/banks/barclays",
      "/companies/taptap-send",              // 3
      "/companies/xoom",                     // 1
      "/companies/instarem",                 // 1
      "/companies/worldremit",
      "/companies/wise",
      "/compare/western-union-vs-moneygram", // 5
      "/compare/paypal-vs-revolut",          // 5
      "/compare/wise-vs-revolut",            // 4
      "/compare/wise-vs-paypal",             // 4
      "/compare/wise-vs-westpac",            // 2
      "/compare/remitly-vs-western-union",   // 1
      "/compare/remitly-vs-taptap-send",     // 1
      "/compare/wise-vs-worldremit",
      // IBAN and SWIFT pages ≥40% similar to another open page (worksheet 06).
      // A rewrite under 40% reopens one in wave 1.
      "/swift-codes/thailand",               // 11
      "/swift-codes/united-arab-emirates",   // 4
      "/swift-codes/hong-kong",              // 4
      "/swift-codes/new-zealand",            // 3
      "/swift-codes/japan",                  // 3
      "/swift-codes/nigeria",                // 2
      "/swift-codes/singapore",
      "/iban/turkey",                        // 4
      "/iban/qatar",                         // 3
      "/iban/ukraine",                       // 2
      "/iban/croatia",                       // 2
      "/iban/cyprus",                        // 1
      "/iban/jordan",                        // 1
      "/iban/georgia",
      "/iban/slovakia",

      // Group C — new ≥45% pairs; the page with more Bing demand stays.
      "/iban/austria",                       // 6 — 45% with /iban/germany (117)
      "/iban/greece",                        // 11 — 45% with /iban/egypt (40)
    ],
  },
];

export const GOOGLE_WITHDRAWN_ROUTES: ReadonlySet<string> = new Set(
  GOOGLE_WITHDRAWALS.flatMap((w) => w.routes),
);

/** Section prefixes whose child pages are hidden from Googlebot. Hubs are not. */
export const GOOGLE_HIDDEN_PREFIXES: readonly string[] = ["/companies/", "/compare/", "/banks/"];

export const GOOGLE_HIDDEN_ROUTES: ReadonlySet<string> = new Set<string>([
  // guides — 2026-10-08, round-3 brief §3.1: the three guides that were
  // noindexed for every engine get the same Google-only exclusion as the rest
  // (Bing indexes them; guideIsIndexable() admits Google-hidden guides).
  "/guides/business-payments-australia-to-india",
  "/guides/business-payments-canada-to-usa",
  "/guides/large-business-transfers-from-china-cny",
  // 2026-11-15 growth-plan guides (blog-plan-nov2026.ts): open to Bing from
  // launch, hidden from Google until a release batch lists them (rule 17).
  // Without this entry /guides/* is Google-indexable by default.
  "/guides/money-transfer-company-goes-bust",
  "/guides/international-transfer-delayed-or-stuck",
  "/guides/send-money-from-india-lrs-tcs",
  "/guides/tax-on-money-sent-to-family-abroad",
  // 2026-12-07 first-transfer offer study (scripts/build-first-transfer-offers.ts):
  // open to Bing from launch; released to Google in batch 6 (owner decision), which
  // outranks this entry — kept so the record shows where it started.
  "/guides/are-money-transfer-promotions-worth-it",
  // 2026-12-07 news: Instarem suspension + TapTap Send outage. In SITEMAP_NEWS_SLUGS
  // (Bing); released to Google the same day in batch 5 (owner decision), which
  // outranks this entry — kept so the record shows where it started.
  "/news/instarem-suspended-taptap-send-outage-2026",
  // 2026-12-13 Wrapped 2026 (scripts/build-wrapped.ts): open to Bing from launch;
  // released to Google the same day in batch 7 (owner decision), which outranks
  // this entry — kept so the record shows where it started.
  "/wrapped/2026",
  // cash-out
  "/cash-out/brazil",
  "/cash-out/kenya",
  "/cash-out/mexico",
  "/cash-out/nigeria",
  // exchange-rates
  "/exchange-rates/history/usd-to-aud",
  "/exchange-rates/history/usd-to-cad",
  // iban
  "/iban/albania",
  "/iban/azerbaijan",
  "/iban/bosnia-and-herzegovina",
  "/iban/british-virgin-islands",
  "/iban/dominican-republic",
  "/iban/estonia",
  "/iban/faroe-islands",
  "/iban/gibraltar",
  "/iban/greenland",
  "/iban/guatemala",
  "/iban/iceland",
  "/iban/kazakhstan",
  "/iban/lebanon",
  "/iban/liechtenstein",
  "/iban/malta",
  "/iban/mauritania",
  "/iban/moldova",
  "/iban/montenegro",
  "/iban/north-macedonia",
  "/iban/san-marino",
  "/iban/serbia",
  "/iban/slovenia",
  "/iban/timor-leste",
  "/iban/vatican-city",
  // send-money
  "/send-money/austria-to-ethiopia",
  "/send-money/austria-to-senegal",
  "/send-money/austria-to-tanzania",
  "/send-money/austria-to-uganda",
  "/send-money/bahrain-to-bangladesh",
  "/send-money/bahrain-to-pakistan",
  "/send-money/india-to-croatia",
  // 2026-10-09, round-3 brief §4.2: 40% pair with switzerland-to-egypt (a
  // ranking URL, so it stays). One indicative quote and no Bing demand leave
  // nothing to differentiate it with — "retain one for Google and apply
  // Google-only noindex to the other". Bing keeps it.
  "/send-money/czech-republic-to-germany",
]);
