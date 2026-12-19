# SendMoneyCompare

International money transfer comparison platform at **sendmoneycompare.com**. Helps users find the cheapest way to send money abroad by comparing 60+ providers across 64+ currency corridors.

## Tech Stack

- **Next.js 16** (App Router, TypeScript, React 19)
- **TailwindCSS 4** with CSS custom properties (Google-style design tokens)
- **Playwright** + **Cheerio** for data scraping
- Deployed on **Vercel** (Pro plan — Vercel Analytics custom events record, unlike Hobby where they were silently dropped)

## Project Structure

```
src/
  app/           # Pages (App Router)
  components/    # 14 reusable components (mix of client/server)
  data/          # Static data + scraped JSON in data/scraped/
  lib/           # Utilities (quotes, affiliates, exchange rates)
scripts/         # 13 scraper scripts (API + Playwright)
public/logos/    # 66 provider logos (PNG/SVG)
```

## Key Commands

```bash
npm run dev              # Start dev server
npm run build            # Production build
npm run lint             # ESLint
npm run scrape:all       # Run all scrapers (API + browser)
npm run scrape:all-api   # API-only scrapers (fast)
npm run scrape:reviews   # Trustpilot ratings

# Guards — prebuild and postbuild run these automatically; a failure fails the build
npm run check:assets     # logo manifest ↔ public/logos, asset paths, title length, derived titles keep their headline (rule 18)
npm run check:links      # every internal link resolves to a page the build rendered
npm run check:indexing   # sitemap ⇔ robots ⇔ canonical agree; sitemap-google.xml ⊂ sitemap.xml
npm run check:headings   # no H2 shared by 10+ indexable pages (postbuild)
npm run check:claims     # no scores, "Best Overall", unmeasured "cheapest", typed ratings (pre + postbuild)
npm run check:swift-codes # no spliced, mis-countried or wrong-length SWIFT codes (prebuild)
npm run check:rendered-text # no word glued to a value in rendered HTML, "216corridors"; no literal "—" (postbuild)
npm run check:ranking    # ranking URLs answer 200 with an <h1> and no noindex (needs a deploy)
npm run check:link-eligibility # internal links only to Google-eligible pages; /go /out nofollow sponsored (rule 14)
npm run check:pwa        # manifest installable, icons/screenshots/shortcuts exist, sw.js bypass + offline revision (prebuild)
npm run check:redirects  # every 301 is one hop to a prerendered page; retired URLs 410 (postbuild)
npm run check:corridor-sort # every corridor provider list descends by payout (postbuild)
npm run check:lastmod    # a lastmod (sitemap.xml and sitemap-google.xml) equals the page's visible "Updated" date (postbuild)
npm run check:link-eligibility # internal links point only at Google-eligible pages; /go /out are nofollow sponsored
npm run build:google-eligible  # regenerate src/data/google-eligible-routes.json (= sitemap-google.xml; prebuild runs it)
npm run check:middleware # middleware bundle ≤1 MB, no quote data: it runs on every page request, and from Sep 20 to Oct 29 2026 it parsed 5.5 MB of quotes (postbuild)
npm run build:corridor-manifest # gone-corridors.ts answers → corridor-render-manifest.json, which middleware reads (prebuild; postbuild --check)
npm run build:payout-gaps  # history → payout-gaps.json, the median day's best-vs-worst gap ($100) for {{PAYOUT_GAP}} (prebuild)

# End-to-end (Playwright, e2e/) — the installed app: manifest, worker, offline, install flows
npm run build && npm run test:e2e        # against `next start` on :3210
E2E_BASE_URL=https://… npm run test:e2e  # against a deployment (CI does this per deploy)
npm run build:pwa-assets # re-render maskable + apple-touch icons (add --screenshots <url>)

# Not a build gate — run periodically and read the output
npm run check:sources    # every external citation still resolves (403/unreachable ≠ dead)
npm run check:rankings   # ranked providers exist in our data; no uncomputed "N/10" scores
npm run check:weight     # heaviest prerendered pages; fails above 2 MB
npm run check:bundle     # heaviest CLIENT JS per page; catches a dataset bundled into a client chunk
npm run build:llms       # regenerate llms.txt + llms-full.txt (also runs in prebuild)
npm run report:sponsors  # Western Union at Impact: counted clicks by day/ad/country; our click log matched to Impact click by click (IMPACT_* in .env.local)
npm run report:people    # every person by country and day: visit → compared → clicked → reached provider, and what /go forwarded (people ledger, no consent needed)
```

## Strict rules — these apply to every page, and most fail the build

Owner decision, 2026-09-27: what the round-2 and round-3 audits taught is
policy site-wide, not a fix for the pages that were audited. Each rule names
what enforces it. Where a rule is not automated, it says how to check it.

1. **Index per search engine; never gate Google with a generic `noindex`.**
   Google-only suppression is `googlebot: noindex` (meta + `X-Robots-Tag`),
   from `robotsFor()`/`xRobotsTagFor()` in `seo-indexing.ts`. A generic
   `robots: noindex` also removes the page from Bing, where the site earns:
   the Sep 20 gate cost 33% of Bing clicks in a week. *Enforced:* `check:indexing`.
2. **Two sitemaps, and GSC gets only one.** `sitemap.xml` = every
   `bingIndexable()` URL (submitted to Bing, pinged via IndexNow);
   `sitemap-google.xml` = the `googleIndexable()` subset, the only sitemap
   submitted in Search Console. Never resubmit `sitemap.xml` to GSC.
   robots.txt names `sitemap.xml` only (freelancer, 2026-10-06: one sitemap
   there; the Google one lives in GSC).
   *Enforced:* `check:indexing` (subset, and no Googlebot noindex in it).
3. **Reopen a page only on evidence, and measure it first.** A page joins
   `BING_DEMAND_ROUTES` on demand data (≥3 Bing sessions in 90 days in GA4, ≥3
   AI-assistant sessions — chatgpt.com, copilot, perplexity — since ChatGPT
   search and Copilot ground on Bing's index (owner decision 2026-10-18, wave
   3), or the IBAN/SWIFT allowlists), never in bulk. Measure duplication before and
   after (8-word shingles over the rendered body, `$RC` splice replayed): no
   existing page may rise more than 0.5 points or cross 30%. Currency twins
   (send-money-to-spain / -germany are USD→EUR) stay closed unless Bing
   already sends them people: owner decision 2026-10-08 (round-3 brief §3.1)
   — no URL with Bing impressions in the brief's BWT export may carry a
   generic `noindex`, twins included (usa-to-europe, india-to-uk,
   india-to-canada, swift-codes/ireland went Bing-only in
   `BING_DEMAND_WAVE_2`). Google is unaffected: they stay `googlebot: noindex`.
   **Superseded for Bing, owner decision 2026-11-11:** every rendered page is
   open to Bing (`BING_DEMAND_WAVE_4`, 102 pages incl. the currency twins).
   Bing sessions were 276–303/week while all of them were Bing-indexable
   (Aug 24–Sep 20) and 160 on Nov 2–8, and 37 of them still drew 3,143 Copilot
   citations while closed. A new rendered page joins Bing by default; the
   evidence and duplication procedure above now gates Google only. Still
   closed to every engine: unlaunched pages (`/tools/fee-impact`), 410s, 301s.
   **Pruning test, owner 2026-12-13:** Bing crawled 86 of the 102 wave-4 pages
   and showed them 11 times in four weeks while its index of the site halved,
   so `BING_PRUNE_TEST` closes half of them plus half of the 18 thinnest
   /companies pages (generic noindex via `BING_CLOSED_ROUTES`, read first by
   `bingIndexable()`); the other half stays open. Judge 2027-01-10 against the
   site-wide Bing trend; record the outcome as a new entry, never by editing
   the lists.
   *Not automated* — the procedure is the check.
4. **A heading names its page; a widget has no heading.** No H2 may appear on
   10+ indexable pages. Template headings take the subject
   (`faqHeading(title, slug)`, `sectionHeading()` in `src/lib/page-headings.ts`,
   "{provider} features", "{a} vs {b}: your questions"). The subject must not
   be text other pages already print: a guide headline of 7+ words is on
   /guides and in every related list, so those guides get a short
   `GUIDE_TOPICS` entry (≤6 words, a last word its siblings don't share) —
   measured, not styled: the first version raised 15 guides and pushed /guides
   over 30%. A widget, ad or navigation block titles itself with a styled
   `<p>`; its landmark (`<aside aria-label>`) names it. *Enforced:*
   `check:headings` (postbuild); the duplication measurement of rule 3 still
   applies to any heading change.
5. **No unmeasured superlative, score or typed rating.** No `N/10` score, no
   "Best Overall", no "consistently / always cheapest", no "cheapest for most
   …" or "best EUR rates for most corridors", no "consistently offers the best
   rate / ranks highest", no hand-crowned "Cheapest …" table label, no
   hand-typed Trustpilot score or average markup. `messages/*.json` is in
   scope — the homepage FAQ lives there and went unscanned until 2026-09-29. Say what we measured —
   `{{CORRIDOR_LEADER:USD:INR}}`, `{{LEADS_SHORT:wise}}`,
   `{{AVG_MARKUP_PCT:slug}}`, `{{TRUSTPILOT:slug}}` — or label an editorial
   pick "Editor's pick". Who leads the most corridors is data too: TapTap Send
   overtook Wise on 2026-10-03 and two guides said "Wise leads more corridors
   than any other provider" for two weeks — use `{{TOP_LEADER}}`,
   `{{TOP_LEADS}}`, `{{LEAD_RANK:slug}}`, `{{ROTATION_RATE}}`
   (`leader-typed`). So is who beats whom on one route: "Lemfi now leads Wise
   for UK-to-Nigeria", typed on July data, was still a guide's description on
   2026-12-18 with LemFi 9th of 13 on £1,000 and Wise 6th — write
   `{{CHEAPER:a:b:FROM:TO:AMT}}`/`{{RECEIVE_DIFF:…}}` or
   `{{CORRIDOR_LEADER_SHORT:FROM:TO}}` (`head-to-head` ratchet). A
   provider's "0% markup" is its own description of its pricing, not our
   finding — we measure Wise at a 0.32% median: write "Wise
   says it adds no markup…" beside `{{AVG_MARKUP_PCT:slug}}` (`zero-markup`
   ratchet, ~371 legacy copies). Never say the UK left SEPA: the EPC kept it in
   SEPA's scope after Brexit as a non-EEA member (BIC + payer address
   required) — ~30 passages said otherwise until 2026-09-29. The FSCS deposit
   limit is £120,000 since 2025-12-01, not £85,000 (`fscs-limit`; ten
   passages fixed 2026-10-23) — the PSR's £85,000 APP-scam cap is separate. Speed is a promise
   unless we timed it: never invent a delivery time (`|| "1-3 business days"`
   printed on 6% of quotes until 2026-10-09; use `SPEED_NOT_PUBLISHED`), and a
   provider's speed statistic ("95% of transfers in under 3 minutes") is ITS
   claim — attribute it and link its source (`speed-fallback` hard,
   `speed-statistic` ratchet). Our own timed transfers live in
   `src/data/research/delivery-tests.json` and time the provider's last step,
   not the recipient's bank. Hand-typed markup figures ("within 0.5–1% of
   mid-market") are legacy debt on a ratchet (`scripts/claims-baseline.json`):
   the count may fall, never rise; so may the "(example)" table cells that
   hold invented payouts. *Enforced:* `check:claims` (prebuild), and
   `check:claims --built` (postbuild) for rule 6.
6. **"Cheapest" or "Best" in a title needs three priced providers.** A
   corridor page compared on fewer than 3 quotes (`MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE`
   in `corridor-title-claims.ts`, round-3 brief §4.3: /send-money/aud-to-bdt
   said "Cheapest Way" on two) says neither in its `<title>` or og title; the
   provider list is sorted by payout (rating breaks ties inside 0.1%,
   indicative quotes are not ranked). *Enforced:* `check:claims --built`
   (`few-providers-title`, via `data-compared-providers`) and
   `check:corridor-sort` (postbuild).
7. **Figures come from data, markups as medians.** See SEO Conventions: tokens
   in `ratings-tokens.ts` or `site-stats.ts`; `markupMedianPct`, never the
   mean. A field rendered without `renderDataTokens()` (provider reviews,
   `providers.ts` pros, non-editorial compare articles) cannot hold a token,
   so it cannot hold a figure a dataset knows either — drop the figure.
   Provider counts are three different numbers and always say which
   (`site-stats.ts`, "THE THREE PROVIDER COUNTS", published on /methodology):
   *tracked* (any live quote, printed "90+"), *compared* for this route
   (`{{ROUTE_PROVIDERS:…}}`), *reviewed* (`{{REVIEWED_COUNT}}`). A lead share
   is `{{LEADRATE:slug}}` (corridors led ÷ compared); `{{WINRATE}}` is days won
   and must be worded as days (`check:claims` `winrate-unlabelled`) — mixing
   the two printed "23 of 97 … 21.7%" on /companies/wise. The quote history
   keeps only the 100-unit send, so a history figure is a $100 figure:
   `{{PAYOUT_GAP:FROM:TO}}` (median day, most vs least delivered, from
   `build-payout-gaps.ts`); the live $1,000 one is `{{SPREAD_PCT:…:1000}}`.
   Two guides (2026-11-29, 12-09) printed the $100 gap as "8–9%, $80–$90 on a
   $1,000 transfer"; the live $1,000 gap on the same routes was 4.6–5.5%.
8. **SWIFT codes come from the directory.** A new or rewritten code is shown
   only when `src/data/scraped/swift-codes.json` (or `bank-details.json`)
   holds it for that bank, matched both ways on distinctive name words, or the
   bank's own site confirms it; otherwise remove it (tables show "—"). Never
   write one from memory. Legacy debt: ~450 codes in content (swift-content,
   corridor-details, guides, IBAN FAQs) pre-date this rule and are not in the
   directory — most look genuine, some do not (an Israel Discount Bank code
   under "DSCB", Raiffeisen Ukraine under "RAIF"); verify before trusting one.
   *Enforced (structure only):* `check:swift-codes` (prebuild).
9. **Never commit build-regenerated files.** `src/data/scraped/*`,
   `public/llms.txt`, `public/llms-full.txt` and
   `public/.well-known/ai-plugin.json` are rewritten by every build and by the
   scrape workflow. Restore them with `git checkout -- <path>` before
   `git add`; never `git add -A src`. The exception is `src/data/scraped/*.d.json.ts`:
   hand-written types (see *Editor & TypeScript load*), committed like code.
   Prebuild also rewrites `src/data/{corridor-recent-providers,payout-gaps,
   provider-names,google-eligible-routes,corridor-render-manifest}.json`:
   each is committed only as a seed so a fresh clone resolves the import.
10. **A space after a JSX value must survive the build.** A text run that
    spans lines and holds an entity (`&rsquo;`) loses the space after an
    expression, and an expression ending a line loses the line break — so
    `{n} corridors` shipped as "216corridors" on /methodology and
    `{country} etiquette` as "Franceetiquette" on every /travel page. Write
    `{value}{" "}word`. Type a character in JSX text, never its escape:
    `—` is decoded inside a JS string but printed as-is in text, which
    put "fees together — and" on the homepage hero and "₹82,784.97"
    on /methodology (Okara bot, 2026-10-15/16). *Enforced:*
    `check:rendered-text` (postbuild).
11. **After a deploy that changes URLs or indexing:** run
    `npm run ping:indexnow` (Bing and the IndexNow engines), and confirm GSC
    still lists only `sitemap-google.xml`.
    Routine pings are automatic and narrow: `indexnow.yml` submits, after each
    successful production deploy, only sitemap URLs whose `lastmod` moved in the
    last 2 days (`scripts/indexnow-changed.mjs`). Until 2026-12-13 every scrape
    run pinged all ~636 URLs, ~5×/day, deployed or not, against a sitemap whose
    lastmod said October; never reintroduce a ping that is not tied to a change.
12. **The service worker never serves a stale figure to someone online, and
    never caches money paths.** Navigations are network-first; a saved copy is
    served only when the network fails, and the worker writes a "copy saved
    on <when>" label into its HTML (it must hold even when no JS runs). `/go`, `/out`, `/api` are never cached, and a `/go`/`/out`
    navigation is answered with the navigation-preload response as-is, so a
    tap reaches the redirect exactly once (a fallback fetch would count the
    click twice). No install prompt may dock at the bottom of the viewport —
    that is StickyBestCTA's. *Enforced:* `check:pwa` (prebuild) + `e2e/`.

13. **New corridor data never creates a page.** Owner decision 2026-10-03: a
    route a scraper starts quoting shows up as provider rows in the comparison
    (`/send-money` results, existing corridor pages), not as a new
    `/send-money/<slug>` page. `src/data/corridor-page-allowlist.ts` is the
    ceiling — the 162 pages rendering that day plus one curated route — and
    `corridorPageRenders()`, the route's `generateStaticParams` and
    `build-corridor-uniqueness.ts` all require it, so data can remove a page but
    not add one. A new page is a deliberate edit to that file. A dip in data
    does not remove one either (owner, 2026-12-07): a route's provider count
    is the larger of today's and the most that quoted it with a fresh quote in
    any snapshot of the last 14 days (`corridor-recent-providers.json`, built
    in prebuild by `build-corridor-recent-providers.ts`), so a scraper outage
    no longer turns pages into 404s overnight — TapTap's and Instarem's did to
    27 pages from Nov 21. *Enforced:* the
    allowlist itself; `check:links` and `check:indexing` see only what it lets
    render.

14. **An internal link points only at a Google-eligible page.** Owner
    decision 2026-10-08 (round-3 brief §5.1–5.4), strict: the eligible set is
    `sitemap-google.xml`, written to `src/data/google-eligible-routes.json` in
    prebuild. A link to anything else — Bing-only pages (`/companies/*`,
    `/compare/*`, `/banks/*`, most IBAN/SWIFT/corridor pages), pages noindexed
    everywhere, redirects, 404/410 — renders its anchor text as plain text, or
    points at the closest eligible page serving the same purpose (a corridor
    page → `/send-money#from=…&to=…`, `compareHashHref()`). Never `nofollow` an
    internal link instead. How: components import `@/components/EligibleLink`,
    never `next/link` (`fallbackHref`, `unlinked="hide"` for arrows and "Read
    review" buttons); rails filter with `isLinkEligible()` *before* slicing;
    HTML bodies pass through `renderDataTokens()`/`sanitizeHtml()`, which end
    with `gateBodyLinks()`. Nothing is hard-coded: when a page is released to
    Google it joins the eligible list on the next build and every link to it
    comes back by itself. Every `/go/` and `/out/` anchor carries
    `rel="nofollow sponsored noopener"` (+ `noreferrer` where it had it;
    `affiliateRel()`). **A link to a provider's own site goes through `/go`**
    (owner, 2026-11-15): a plain `https://www.remitly.com/…` citation sent
    Remitly readers with no Impact click and, under `noreferrer`, no referrer.
    For every site in `PROVIDER_SITES` (affiliate.ts; Remitly, and TapTap Send
    since 2026-12-13 incl. its business/help/support sites)
    `gateBodyLinks()` rewrites the anchor to `/go/<slug>?page=<path>`
    (`&site=<label>` for a sub-site), which counts the click and deep-links
    through the affiliate link (Remitly: Impact `u=`; TapTap: its
    `ref=sendmoneycompare` on the cited page itself);
    JSX source lists use `trackedProviderLinkProps()`. Write the provider's
    real URL in content (check:sources still verifies it); the build tags it.
    TapTap's JSON-LD `url` is its referral link too (`publishedProviderWebsite()`,
    owner 2026-12-13: every TapTap link an AI agent reads from us carries our
    referral).
    **Bing-only pages may link each other** (owner decision
    2026-11-15, Bing readout): a page in sitemap.xml but not
    sitemap-google.xml may link any other such page, so the ~350 Bing-only
    pages are no longer found through `sitemap.xml` alone (347 now link a
    median of 8 others). The source of every such link is a page Google is told
    not to index, so Google's link graph is unchanged. How: each Bing-only page
    route calls `setLinkSource(path)` before rendering (a per-request React
    `cache()` scope; client components stay Google-only), the list is
    `bingOnlyRoutes` in `google-eligible-routes.json`, and the checker uses
    `isLinkEligibleFrom(source, href)`. A new Bing-only route must call
    `setLinkSource`, or its links stay Google-only. One exception,
    round-4 brief §0.3 Option A (2026-10-28): the `/companies` and `/compare`
    hubs link their major reviews and comparisons even while Google is not
    shown them — `HUB_CHILD_LINKS` in `link-eligibility.ts`, rendered through
    the `hub` prop of EligibleLink/Card, accepted by the checker for exactly
    those hub → child pairs. Owner decision 2026-12-07 (Bing readout) adds the
    `/iban` and `/swift-codes` hubs: each links every country page it lists
    (`HUB_CHILD_PREFIXES`, one path segment under the hub; IBAN and SWIFT
    pages were Bing's earners and 50 of them showed as plain text on their
    hubs). *Enforced:*
    `check:link-eligibility` (postbuild; built HTML: links to non-eligible
    pages, /go rel, and §5.3 — every eligible page has in-content links from
    3+ other eligible pages; `--hubs` prints unique links per page).

15. **A retired URL answers once: 410, or one 301 to the same intent.** Round-3
    brief §3.2 (2026-10-08): 78 corridor 301s led to a different country's
    page (belgium-to-cameroon → austria-to-cameroon), 9 rate pairs to the
    /exchange-rates hub, and locale URLs into chains and 410s — Google reads
    all of those as soft 404s. A 301 may only point at the same corridor or
    currency pair (a rate pair → that pair's rate history is the same query);
    anything else is 410. `src/lib/retired-urls.ts` is the one answer
    (middleware responds with it); retired locale prefixes resolve the English
    path first, and a locale corridor whose English page does not render is
    410. *Enforced:* `check:redirects` (postbuild) — every redirect source is
    one hop to a prerendered page.

16. **A date says when the content changed, and the sitemap agrees.** Round-3
    QA (2026-10-09): 16 SWIFT pages printed the build time as "Updated" while
    their lastmod said March, and 40 eligible pages had no date or author.
    One content date per page family lives in `src/lib/content-dates.ts`; the
    page's byline and `sitemap.ts` both read it. Never "today", build time or
    the 6-hourly data stamp as "Updated" — live figures get their own line
    ("Rates collected …"). Bump a family's date only when what it says
    changes. A page that prints a data date as "Updated" fails the build the
    first time a scrape moves it (/iban/*, 2026-10-10). *Enforced:*
    `check:lastmod` (postbuild, both sitemaps).
17. **Google gets pages back only on its own response, after QA, never by
    date.** Round-4 brief (2026-10-27, owner: "do what he says"): a page opens
    to Google only in the brief's waves (Section 6, worksheet 11) once a
    checkpoint passes — CP1 Google crawling HTML, CP2 first hubs indexed, CP3
    ≥50% of the last wave indexed 28 days on — and only after the worksheet-12
    QA checklist and a change-log row (worksheet 14). `GOOGLE_RELEASE_BATCHES`
    in `search-engine-routes.ts` (one entry per batch, never edited) opens a
    page from the deploy that lists it: it loses `googlebot: noindex`, joins
    sitemap-google.xml and the link manifest (its links return, rule 14), and
    fails `check:link-eligibility` without 3 in-content links from eligible
    pages. `released` is the record of that day, not a switch: until
    2026-10-28 a batch waited for the first build on/after its date
    (`SMC_BUILD_DATE`), so batches 2–3 went out while the freelancer had asked
    for a pause. `GOOGLE_WITHDRAWALS` outranks every batch: 2026-10-28 withdrew
    83 URLs (worksheet 02 — off-topic, forecasts, seasonal, 1–2-provider
    routes, short news, ≥40% pairs, and 32 of batches 2–3), Google-only, so
    Bing keeps them (`bingIndexable()` admits a withdrawn page). Monitoring:
    days 7/14/28/45 after each stage (worksheet 13).
18. **A title keeps the words people search.** Bing readout 2026-10-18: on
    2026-09-02 `seoTitle()` cut 44 guides to the first clause of their
    headline ("What Is a SWIFT Code? Find Your Bank's BIC Code (2026)" →
    "What Is a SWIFT Code? | SendMoneyCompare"), and those guides lost 41% of
    their Bing visits in two weeks while the 79 untouched guides held level
    (+3%). The ladder now drops a "(2026)" before a clause, and a derived
    title that keeps under 60% of its headline's content words fails the
    build: write a `metaTitle` (guides, news) or `BankMeta.metaTitle`. Never
    ship a site-wide title or robots change without a held-out group to
    measure it against. Live per-page tests (2026-12-07, judge from ~12-28 on
    the named queries' Bing clicks): `/compare/western-union-vs-moneygram`
    (`TITLE_TESTS` in the compare route; "moneygram western union") and
    `/banks` ("international transfer fees", "comparing wire transfer fees
    among major banks"); from 2026-12-07 evening, judge from ~2027-01-04:
    `/iban` ("iban checker" ~9,700 Bing searches/week, "iban validator",
    "check iban": the checker was there, the title said "Lookup"),
    `/swift-codes` ("swift code checker", with the new `SwiftChecker` +
    `/api/swift-lookup`) and `/companies/remitly` ("remitly money transfer",
    `TITLE_TESTS` in the companies route). Every other page in each family is
    the held-out group. *Enforced:* `check:assets` (`titleKeepsHeadline`,
    prebuild).

## Editor & TypeScript load

TypeScript infers a type from every imported JSON file. `rate-insights.json`
(28 MB) alone took the project check to 1.4M types and 3.8 GB, past the
editor's TypeScript-server limit, so Cursor's TS server crashed. A
`<name>.d.json.ts` beside the file (`allowArbitraryExtensions` in tsconfig)
declares its type instead; the bundler still imports the real JSON. With
declarations for rate-insights and the three largest quote files the check is
~2.0 GB / 256K types / ~14s. Give any new multi-MB JSON import one. Measure
with `npx tsc --noEmit --incremental false --extendedDiagnostics`.
`.vscode/settings.json` keeps the file watcher off `.next` and the history
snapshots; `.cursorindexingignore` keeps generated data out of the index.

A slow build is usually a loaded machine: unloaded, `npm run build` is ~1.5
min (prebuild ~15s, `next build` ~67s, postbuild ~8s). Stop any dev server you
start (`/private/tmp/*` previews ran for days at 4–6 GB each), and check
`sysctl vm.swapusage` before blaming the code.

## Live activity toast

One small card, site-wide, under the header: it slides in with one real thing,
stays ~6 seconds (longer while hovered or focused), slides out, and the next
comes 10–15 seconds later, so it never covers the page for long and needs no
scrolling. "Someone in Mexico chose InstaReM for $1,000 · USD → MXN · 2 min
ago" (provider logo with the reader's circular flag as a badge), "InstaReM
pays ₹96,164 for $1,000 · top of 20 quotes", "Readers' picks paid a median
$31 more per $1,000 than banks". Its top line is the counter: "Live · 3
people here now" (last 5 minutes, the reader included, so from 2), else "Live
· 14 people in the last 6 hours". Wide screens: bottom-left, lifted above
whatever is docked there when it shows — forex ticker, Send bar, guide nudge,
cookie banner (`.pwa-lift`, `[data-forex-ticker]`); the WhatsApp pill is
bottom-right. **Phones (<640px, owner 2026-10-06, shipped 2026-10-17): one
slim banner instead** (`LiveActivityBanner`, 34px, one line) at the lowest
spot nothing docked uses — 8px from the bottom, or just above the Send bar
and pills. Always on: the next item every 5–7 seconds, each shown once per
visit (sessionStorage), the last one staying when they run out. Stacked
Instagram-style bubbles were tried and rejected: too big, and they sat on a
Send button. Never over a focused field, a dialog or the welcome-back card;
never on /go, /out, /privacy, /terms, /cookies; × hides it for the visit.
Mounted once in the layout: `src/components/live-activity/`.

- **First-party, live to the second.** `src/lib/live-activity-beacon.ts`
  (started by GA4PageviewTracker, fed by `trackCompareSearch`,
  `trackQuotesViewed`, `trackProviderClicked`) posts to `/api/live-activity`,
  which keeps it in **Upstash Redis, Free plan** (Vercel Marketplace; env
  `KV_REST_API_URL`/`KV_REST_API_TOKEN` or `UPSTASH_REDIS_REST_*`), REST only,
  no client library. `src/lib/activity-store.ts` says what is kept and the
  command budget (Free = 500K/month). Without the env vars every write no-ops
  and the strip runs on the GA4 history alone, grey pill, "Recent activity".
- **Only people count, and every item is real.** Nothing is sent without
  analytics consent (see *Consent*), nor until the
  page has been visible 3 seconds AND the reader scrolled, tapped or typed;
  `navigator.webdriver` never sends (our e2e runs set it). Amounts come from
  the comparison (`trackQuotesViewed`/`trackCompareSearch`); a choice carries
  the amount last compared on its route. The server takes
  the country from Vercel, never the client; routes must be listed
  currencies, providers known and not hidden; one event per reader + action
  + route per 30 minutes, 20 per IP an hour; crawler UAs dropped. No cookie:
  a visitor is an HMAC of IP + UA + day, kept only inside HyperLogLogs.
- **GA4 can't feed this.** Its hourly data lands ~8 hours late, realtime has
  no route, and the org blocks service-account keys
  (`iam.disableServiceAccountKeyCreation`). `src/data/research/live-activity.json`
  holds real GA4 events from Oct 4–5 2026 as opening history; they age out
  after 48 hours.
- **30-day lines** (`reader-pulse.json`): `scripts/build-reader-pulse.ts
  --input=<saved GA4 pull>`, run by hand. Choices are priced by
  `scripts/lib/reader-choice-pricing.ts`, shared with the September study, so
  the two cannot disagree; countries need 2+ engaged sessions and 30s+ in 30
  days; sanctioned jurisdictions, Russia and Belarus are never shown. The strip
  drops these lines 45 days past their window.
- **Rendered in the browser** (`data-nosnippet`): the same sentences SSR'd on
  every guide and hub would raise each page's shared-text share (rule 3).
- **Events:** `live_activity_shown` (`placement`, the first card of a page
  view), `live_activity_clicked` (`placement`, `kind`: compared | chose | rate
  | savings), `live_activity_dismissed` (`placement`).
- **One live widget per page.** A site-wide "SiteSavingsBar" under the header
  (providers count, specialists-vs-banks %, a 5-minute "next rate check"
  countdown) was built in parallel on 2026-10-05 and not shipped: it pushed
  every page's content down, printed the same text on every page, and its
  countdown implied provider quotes refresh every 5 minutes (they refresh
  every 6 hours). An in-content strip version of this feature was replaced
  by the toast on 2026-10-06: the owner wanted it visible without scrolling.
  The same day the owner had the /send-money "ComparisonStatus" card removed
  (big provider count, "Next rate check 4:55" countdown, Refresh button) and
  the one-line results header restored: the same countdown theatre, on the
  page whose Send buttons matter most.

## Browser extension (Chrome / Edge)

`extension/src` (plain ES modules, MV3) → `npm run build:extension` →
`extension/build` + store zip; `extension/README.md` has the store checklist.
Compare / Convert (multi-currency, 1D–30D changes) / Offers / Rates tabs, the
site's live activity strip (read-only), right-click "compare this amount", `smc`
address-bar keyword, rate alerts, and a price check on 30 provider sites (optional
permission; never banks; read-only) that says whether the transfer on the page is
a good deal, from the same verdict as the popup (`extension/src/lib/verdict.js`). Its only data source is
`/api/ext/v1/{compare,rates,history,activity}` (`src/lib/extension-api.ts`); rates
come from the licensed currencyapi feed when it is fresher than the XE snapshot,
and the popup says "Live" only while the source's timestamp is minutes old. It reads
`generateQuotes()`, `collapsedProviders()`, `tiedAboveLargerPayout()` and
`MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE`, so the popup prints what `/send-money`
prints. **v1 is a contract with installed copies**: add fields, never change or
remove one; a breaking change ships as v2 beside v1. The endpoints are public
and cookie-free with `Access-Control-Allow-Origin: *`, which is why the
extension needs no host permission. Send buttons go to `/go/<p>?src=extension`.
Events are opt-in only (welcome page on install, Settings): `POST /api/ext/v1/events`
→ GA4 (`src/lib/extension-events.ts`: allowlisted names, `cta_source=extension`,
random per-browser id deleted on opt-out; `provider_clicked` with `placement`
extension_*). Without opt-in, `/go?src=extension` redirects are counted daily
with no id (`qualified_redirect_extension`). Links into the site carry
`utm_source=<browser>-extension`. `e2e/extension-api.spec.ts` asserts the v1
contract on every deploy; `npm run test:extension` smoke-tests the built
package against production.

**The site offers it before the app on desktop Chromium** (owner decision
2026-10-20; live in the Chrome Web Store since 2026-10-19). Every install
surface asks `prefersExtension()` in `src/lib/browser-extension.ts`: the header
pill ("Add to Chrome"; the narrow-window menu's row below 640px), the in-flow
`<InstallSlot>` offer (same rules and shared snooze as the app's) and the /go
review card. One extension action per page (2026-12-18): the header's
"Chrome extension" overview dialog and the footer's extension card are gone, and
the footer's install link offers only the app, so it is absent where the
extension is preferred (`ExtensionDetailsButton` is unused). Phones, Safari, Firefox
and the installed app keep the app path. Extension 1.0.1+ answers the site
(`externally_connectable`), so readers who have it are offered the app instead;
e2e contexts answer yes by default (`hasExtension` fixture option,
`e2e/extension-offer.spec.ts` sets it false). Funnel: `extension_offer_shown`
/ `_clicked` / `_dismissed`, `extension_detected`, `extension_install_confirmed`,
and the same steps with no identifier in `ext:v1:<day>`
(`scripts/report-extension.mjs`).

## Data API (/developers, /api/v1)

Owner decision 2026-12-13: free, but **every call needs a key**, the key is
**emailed only** (never shown on the page: the email is what proves the
address), and a free key makes `FREE_DAILY_LIMIT` (100, `src/data/api-plans.ts`)
requests a day that reach the function (CDN-cached repeats do not count). Past
it the answer is a 429 telling them to write to us; raise a key with
`npm run api:limit -- <email> <n>`. Keys were optional from 2026-12-07 and
~300 uncached keyless calls a day (RemitHarbour, Python/Node scripts, apps
reading `/api/ai` quotes) produced zero keys. Keyless exceptions: the
/developers demo (browser-set `Sec-Fetch-Site: same-origin` + Referer
/developers, 20/min per IP) and, on `/api/ai` quotes only, an AI assistant
fetching for a person (`assistantSource()`). Only a keyed answer may be
CDN-cached (its URL carries the key); every keyless answer is
`private, no-store`, or a cached copy would reach callers the function
refuses. The response shape is still a v1 contract (add fields, never change
or remove one). `/api/ext/v1/*` stays keyless: installed extension copies have
no key. `src/lib/api-keys.ts` has the rules; `npm run api:usage` the counts.

## Installed app (PWA)

The site installs as an app on Android, iOS, macOS, Windows and ChromeOS.

- **Manifest**: `src/app/manifest.ts` → `/manifest.webmanifest`, the only one
  (a divergent `public/manifest.json` was removed 2026-09-29). Icons: `icon-*.png`
  (any), `icons/maskable-*.png`, opaque `apple-touch-icon.png` (iOS paints
  transparency black). Screenshots in `public/pwa/` feed Chrome's richer install
  dialog.
- **Worker**: `public/sw.js`, hand-written, registered by `PwaManager` in
  production only (dev unregisters it — `next dev` and `next start` share
  localhost). Strategy and update rules are in its header. Editing
  `public/offline.html` requires updating `OFFLINE_REVISION` (check:pwa prints
  it). **Kill switch:** `NEXT_PUBLIC_DISABLE_SW=1` + redeploy unregisters it and
  clears its caches on the next page view.
- **Install flow**: `PWA_INLINE` (inline-scripts.ts, hashed) captures Chromium's
  one-shot `beforeinstallprompt` before hydration. `src/lib/pwa.ts` names the
  platform path (`prompt`, `ios-safari`, `mac-safari`, `android`, …). Surfaces:
  the header "Install app" pill (desktop, SSR'd `invisible` so the header never shifts), the
  mobile-menu row, and `InstallPrompt` — an **in-flow banner**, never fixed.
  Pages mark where it may appear with `<InstallSlot placement="…">`
  (`data-pwa-install-slot`; the layout adds `article-end`, /send-money has
  `comparison-end` after the results); `PwaManager` portals the one offer into
  the first slot once the reader scrolls it into view — from the 2nd page view,
  never while a form field has focus or a dialog is open, never on /go, /out,
  /privacy, /terms, once per session, 30-day snooze, never before cookie
  consent. Copy follows the placement prefix (`business-*`, `guide*`, other);
  `pwa_install_prompt_shown` carries `placement`. Safari has no API, so
  iOS/macOS get step-by-step `InstallDialog` instructions.
- **In the app** (`display-mode: standalone` or `minimal-ui`, or
  `html[data-app-mode="true"]` set by PwaManager): `.pwa-hide-standalone` drops
  the install buttons and desktop nav, `.pwa-app-nav` shows a Compare / Rates /
  Guides bar under the header, `.pwa-secondary-chrome` hides the back-to-top
  and WhatsApp pills, and `.pwa-lift` raises every bottom-docked bar by the
  iPhone home-indicator inset, matching ForexTicker — all CSS, so they hold at
  first paint. `start_url` is `/send-money` (the task); `id: "/"` is fixed, so
  existing installs keep their identity. `OfflineNotice` renders in the layout,
  sticky under the header, not fixed over it.
- **Events** (dual-sinked): `pwa_install_prompt_shown`, `pwa_install_clicked`
  (`surface`, `platform`), `pwa_install_outcome`, `pwa_install_prompt_dismissed`,
  `pwa_installed` (`install_method`: `appinstalled` on Chromium, `first_launch`
  on Safari — it never fires appinstalled, but a Home Screen/Dock app starts
  with empty storage, so its first launch is the install), `pwa_launch` (once
  per app session; `os`). **Usage from the app:** GTAG_INLINE stamps
  `display_mode` (standalone | minimal-ui | browser) on every GA4 hit from the
  first page_view, plus user property `app_display_mode`; `dual()` adds it to
  Vercel events fired in the app. GA4 needs these registered as custom
  dimensions to report them (the Composio GA4 connection is read-only).
- **CI**: `.github/workflows/e2e.yml` runs `e2e/` against
  https://sendmoneycompare.com after each successful production deployment,
  skipping data-only scrape commits. The custom domain is outside Vercel
  Authentication, so no bypass secret is involved; previews are not tested.
  Tests block third-party tags, so runs never reach GA4, Clarity or Vercel
  Analytics.

## Welcome back (returning visitors)

A return visit (30 min without activity) opens with the visitor's last
comparison: "Still sending money to Pakistan?", 1,300 USD → today's top payout,
and how it moved since they looked. `src/lib/last-search.ts` holds the rules;
`WelcomeBackManager` (layout) decides, `WelcomeBackCard` (lazy) renders.

- **What is remembered** (localStorage `smc_last_search`, never sent): a pair the
  visitor *chose* — /send-money reached with URL params or edited, the homepage
  converter edited — never a geo default. A corridor page read (`RememberCorridor`)
  is a weaker `page` record that never replaces a live search.
- **The payout change** compares like with like: only /send-money records the
  top quote (live-rate basis, as the card prices); other sources omit it.
- **When**: first page of a return visit only, after consent, never over a
  dialog, a focused field or the install banner (PwaManager yields to it too),
  never on a page already showing the pair (`data-smc-corridor`). Fixed under the
  header — the bottom is StickyBestCTA's. × or "New search" closes it for good;
  3 unanswered visits or 60 days retire it; a new search re-arms it.
- **Events**: `welcome_back_shown` (`kind`, `days_since`, `change`),
  `welcome_back_clicked` (`action`: compare | new_search), `welcome_back_dismissed`.

## Data Flow

1. **Scrapers** (GitHub Actions, every 6hrs) collect quotes from provider APIs and websites.
   **Never a live fetch** (owner, 2026-11-20): no page, `/api/*` route or
   extension endpoint calls a provider at request time, partner keys included.
   Prices reach the site only through scraped files. `/api/quotes/live` (Wise's
   comparison API per request, Sep 6) outlived the rule until 2026-12-13: the
   /compare verdict printed its raw figure beside the table's restated one
   (₹92,050.00 vs ₹92,050.77 for the same Remitly quote). Removed.
2. **`src/lib/unified-quotes.ts`** merges sources by tier: 1 direct (first-party
   API/calculator) > 2 Wise Comparison API > 3 Monito > 4 Exiap > 5 RemitRoutes.
   A better tier wins a provider+amount **unless the other row is >24h fresher**;
   rows >72h behind the freshest row are quarantined as stale; rows that cannot be
   true are quarantined by `src/lib/quote-integrity.ts` (beats interbank outside
   `PARALLEL_RATE_CURRENCIES`, absurd markup/fee). RemitRoutes (tier 5) is
   gap-fill only: its rows are dropped for any provider a better tier covers on
   the corridor, at any amount — it stamps one all-in estimate at $200/$1,000/
   $5,000, which put Wise at a 2–5% "markup" on 257 slots until 2026-09-29 —
   and its USD-origin Wise rows are never used (median +3.27 points vs Wise). Every row is restated to
   "recipient gets for a total outlay of `sendAmount`" whatever the source's fee
   convention.
3. **`generateQuotes(amount, from, to)`** in `src/lib/quotes-engine.ts` returns what
   every comparison table renders (priced at the amount, hidden providers and
   transfer limits applied). Anything else that publishes a ranking — social
   posts, studies — must read it, not the raw files.
4. **History**: `aggregate-history.ts` snapshots all live files each run
   (`history/quotes-*.json.gz`) and rebuilds per-corridor series with the same
   tiers and guards → rate-insights → consistency index, SendScore, corridor
   leaders. Ranking by a raw `receiveAmount` is how Ria's promo rows became "the
   usual leader" on 40 corridors until 2026-09-27.
5. **Trustpilot ratings** are overlaid from `data/scraped/trustpilot-ratings.json`

## Design System

CSS variables in `globals.css` follow Google Material style:
- `--color-primary: #1a73e8` (Google Blue)
- `--color-on-surface: #202124`, `--color-on-surface-variant: #5f6368`
- `--color-surface-dim: #f8f9fa`, `--color-outline: #dadce0`
- `--color-primary-surface: #e8f0fe` (tinted backgrounds)

Use design tokens via `var(--color-*)` in Tailwind arbitrary values, e.g. `text-[var(--color-primary)]`.

## Routing Conventions

| Pattern | Example | Purpose |
|---------|---------|---------|
| `/companies/[slug]` | `/companies/wise` | Provider review |
| `/compare/[slug]` | `/compare/wise-vs-remitly` | Head-to-head comparison |
| `/send-money/[corridor]` | `/send-money/usa-to-india` | Corridor landing page |
| `/guides/[slug]` | `/guides/how-to-send-money-abroad` | Guide article |
| `/go/[provider]` | `/go/wise` | Affiliate redirect — TapTap direct, every other provider via the review page |
| `/go/[provider]/review` | `/go/wise/review?from=…` | The stop before a non-TapTap provider: Continue, TapTap cross-sell, app, WhatsApp |
| `/out/[provider]` | `/out/wise` | Affiliate redirect (alt), same rules |

**The review page (owner decision 2026-10-05).** A click to any provider but
TapTap Send lands on `/go/<provider>/review` (the route 302s there with the whole
query; `decideRedirect` in `redirect-decision.ts`). Its Continue goes back
through the route with `?continue=1`, which forwards. It is a real page in the
layout, rendered per request, noindex, under /go so robots.txt and the worker's
bypass already cover it. Keep "Continue to <provider>" the first, obvious
action: TapTap is offered beside the visitor's pick, never in place of it, and
only with the quote the comparison ranks (`partnerQuoteFrom`). Events: page
`go_review_shown` (`partner`, `origin`) + server `interstitial_impression`;
Continue `go_review_continue` + server `interstitial_continue`; each offer
counts its own view with source/placement `go_review` — TapTap card
`provider_cross_sell_viewed`, WhatsApp `whatsapp_cta_viewed`, app card
`pwa_install_prompt_shown`. A view counts on the visitor's first pointer,
touch, wheel or key, never on render, and GA loads there only on the same
signals (no 4s timer, no scroll): rendered-and-left visits are the China /
Singapore browser-spoofing bots that hit /go directly — 91% of
`go_review_shown` and half of all GA4 sessions in Oct 5–10 2026. The
reached-the-provider count is `interstitial_continue` (server beacon); the
client `go_review_continue` is lost when Continue is the first tap.

**Continue forwards a person, not a crawler** (2026-12-17): ReviewContinue
marks the href `h=1` on press; a `continue=1` hit with neither that mark nor a
valid click token is sent to the provider's plain site
(`untrackedProviderUrl`), not its affiliate link, and reported
`redirect_untracked`. Crawlers following the link had been forwarded 14–43
times a day per provider.

**Sponsorships** (`src/data/sponsorships.ts`; Western Union, USD and CAD
routes, visitors in the US and Canada, 2026-12-18 → 2027-03-31, owner
2026-12-17/18): a paid term adds "Sponsored" placements in the sponsor's own
colours (client-only `SponsorCard`: a card under the corridor hero's
top-ranked card (the corridor page's only one), a card beside each comparison
on /send-money, home and in guides whose table prices a covered route, a `SponsoredTag` and accent on its own row, its
own review, compare and /go review pages; `SponsorFeature` (`featured`, owner
2026-12-18: WU's three deliverables) with its quotes on its priority routes in
the home hero, atop /companies and on its own review, for every visitor; for
every visitor too (`everywhere`, same evening: "make the bar and video global
too", then "make the route-less card and offer global too") a `SponsorBar`
under the header on every page, `SponsorVideo`, its Impact video ad, at the
end of every third content page that carries no sponsored card, and
`SponsorGeoSwap` in route-less paid slots (/compare, the converter, the
/guides hub), so TapTap's paid card stays only on routes from other
currencies; the US offer prints route-less for everyone, outside the US in
its `elsewhere` wording, "US senders: …", and on routes only from USD) and,
with `direct`, every hit on its /go link
but a self-declared crawler, and every Continue, goes straight to its Impact
link, like TapTap's (owner 2026-12-18: "make sure it's on every click or
redirect"; a tap faster than the click-token fetch, most phone taps, had
stopped on this review page: 14 of 24 WU hits in the first 3 hours). **No
one is held** (owner, 2026-12-18 evening: "No one should be held just … show
WU and take them via link tracking no stopping"): a bare /go hit from
outside the sponsor's `countries`, opened outside our pages, forwards too;
the out-of-market hold that sent those to this review page that day (most
day-1 WU clicks at Impact came from VE, UZ, PK, JO…) is gone, and the ledger
still records where each began (`fwd:direct:<origin>`). Each
click names its Impact creative (`/go?ad=`, `NETWORK_ADS` in affiliate.ts);
each placement fires Impact's view pixel once on screen (`SponsorImpression`),
from westernunionfinancial.sjv.io, not imp.pxf.io (EasyPrivacy blocks
pxf.io), and only where no consent banner is asked and analytics is on. The
video and its poster are served from /sponsors/ (EasyList blocks
impactradius-go.com). Impact's own sync hop, ojrq.net, is in EasyList for
clicks and views alike: an ad-blocker user's click reaches Impact only if
they press Proceed on the blocker's warning; never route around it. A card
runs only where the sponsor pays within `MAX_SPONSOR_GAP_PCT` (5%) of the top
payout. Above-the-fold placements hold their space in the server HTML
(`.sponsor-strip-slot`; the bar via THEME_INLINE's `html[data-geo]`), so
nothing shifts: the first hero strip without it measured desktop CLS 0.20
(`.has-offer` holds the taller strip). **At most the bar plus one card a page**
(owner 2026-12-18: "make sure we haven't overcrowded"): the corridor page lost
its second card after the list, and the video yields to any card. **An
`offer`** (WU: "$0 transfer fee on your first online transfer", US senders,
from westernunion.com 2026-12-18) prints in the sponsor's words with its
conditions and an "Offer terms" link (`/go?page=`), counted under its own
creative (3957404), and never beside a quote that already shows no fee
(`sponsorOffer()`; WU charges $0 on USD→INR at $1,000). The bar and video, mounted
once in the layout, read what the page prints: every fee label marks itself
`feeFreeMark()` (`data-fee-free=<slug>`), and `useFeeFreeOnPage()` drops the
offer while the sponsor shows at no fee, so a new quote renderer must spread
it too (2026-12-18). Recheck it on the sponsor's site
before the term's end; quotes keep the standard fee. **One sponsor per
page** (owner: "weird how do 2 sponsors same time"): where the sponsor's card
runs, TapTap's Sponsored card does not (`routeSponsorPlacement()` in
`src/lib/sponsor-placement.ts`). TapTap keeps what it earns there (row, rank,
the hero's top-ranked card) and every paid slot elsewhere, including other
providers' review pages, where it is offered on its measured payout. Ranking, quotes and sort order are untouched (rules
5–6). Clicks carry Impact `subId2` = route and `subId3` =
`sponsor_<slug>:<surface>:<priority|other>`.

## Consent (asked only where the law requires it, owner decision 2026-10-18)

The banner asks only in the EU/EEA, the UK and Switzerland, or when the
country is unknown (`CONSENT_REQUIRED_COUNTRIES` in `src/lib/consent.ts`, read
from the middleware's `geo-country` cookie, Vercel's header on a first
request). Everywhere else analytics and Clarity replay run by default, and
Cookie settings or Global Privacy Control turn them off; Do Not Track is not
honoured (no law requires it). History: a worldwide opt-in shipped at ~15:00
on 2026-10-18 and the banner was shown 1,637 times for 1 Allow, so GA4,
Vercel and the "people here now" counter fell to almost nothing while real
traffic held; it was reverted to this rule the same evening. The cookie is
`smc_consent=v2.<analytics>.<replay>` (180 days); a stored choice always
wins, and a legacy automatic grant is not consent. Footer and /cookies
"Cookie settings" (`CookieSettingsButton`) reopen the choice; withdrawal
clears `_ga*`, `smc_vid`, `_clck`/`_clsk` and reloads.

- **One decision, four places:** `effectiveConsent()` (components, hooks),
  `requestAnalyticsAllowed()` (server: /go, /out, /api/track, live-activity,
  middleware `smc_vid`), and the `allowed()` that `GTAG_INLINE` /
  `CLARITY_INLINE` embed (`allowedFn` in inline-scripts.ts, built from the same
  list — editing the list changes both CSP hashes). The server reads the
  cookie's country before the header so it agrees with what the page decided.
- **Analytics** (GA4 Basic Consent Mode where asked — no Google request and no
  replay of earlier events before Allow; Vercel Analytics; server GA4; the
  live-activity beacon; `smc_vid`; the Trustpilot widget) follows the analytics
  choice. **Replay** (Clarity) is its own choice in Settings; "Allow" grants
  both. Clarity's advertising storage is always denied.
- **The banner never covers the Send bar** (rule 12): it measures the wide
  `.pwa-lift` bars and the forex ticker and sits above them, compact on
  phones. Allow and No thanks are styled identically (regulators require
  equal prominence); the copy asks for help improving comparisons and must
  stay true: rates never change, nothing is used for ads.
- **Redirects never depend on it.** /go and /out forward every click with its
  `click_id`; without consent they skip the visitor id and the GA4/Vercel
  events, and only `qualified_redirect` is counted.
- **Traffic without consent:** `TrafficTally` → `/api/tally` →
  `src/lib/traffic-tally.ts` counts engaged page views (first pointer, touch,
  key or scroll; never automation or crawlers) as daily totals per country,
  landings apart — no id, page, referrer or device storage, 90 days, one Redis
  command per view. It is the line that stays comparable across consent
  changes. `node --env-file=.env.local scripts/report-consent-metrics.mjs`
  prints it with the consent totals (displays, choices, qualified redirects).
- **What a reading means:** GA4 and Vercel are not comparable across
  ~15:00 2026-10-18 → that evening's deploy, and EU/UK/CH counts are only
  the visitors who allow. Judge traffic volume on the tally.
- **AdSense is paused** (`AdSenseLoader` renders nothing): analytics consent is
  not advertising consent. It returns only with a Google-certified CMP.
- Tests: `node scripts/consent.test.cjs`, `e2e/consent.spec.ts` (picks the
  region with a `geo-country` cookie, which the middleware keeps).

## GA4 measurement

Audit 2026-10-11 (property 284608262; Composio's GA4 token is read-only, so
Admin changes are made in the GA4 UI). In the EU/EEA/UK/CH GA4 sees only
visitors who allow analytics (see *Consent*).

- **People are counted in the people ledger, not GA4** (owner 2026-12-18:
  "track every single person … each country"). `src/lib/people-ledger.ts`
  counts, per country and UTC day, distinct people (HyperLogLog of the live
  activity store's daily IP+UA HMAC: no id kept, no cookie, nothing followed
  across days, so no consent needed) at each step — loaded (a page whose
  script ran, before any touch: people who leave at once count too, and so do
  automated browsers that run it; from 2026-12-18 evening), visit (engaged page),
  compared (`compare_search` + `compare_edited`), clicked (an on-site Send
  click: the /go hit carries AiSourceInjector's `click_id`), outside (came to a
  /go link opened outside our pages), reached (forwarded to a provider) — and
  what /go did: `fwd:site`, `fwd:pressed`, `fwd:direct` (a /go link from
  outside, forwarded at once: TapTap, a direct sponsor), `held` (one from
  outside sent to the review page first), `fwd:plain`. `npm run report:people`.
  **Never call a click or a visitor fake or a bot** (owner, 2026-12-18: "no
  clicks are fake … you don't know how those users are coming"): describe them
  by where the click began — our pages, or a /go link from outside. Why the
  ledger: in the 28 days to 2026-12-17 the banner was shown 845 times for 40
  Allows, and each /go hit from outside appeared in GA4 as a separate one-hit
  user with no session (~60K), so GA4 users cannot be read as people.
- **Every /go and /out hit is logged, one line each** (`src/lib/click-log.ts`,
  owner 2026-12-19: "make sure its loggin eveythting"): `clk:v1:<day>` in the
  same Upstash store, 90 days — time, provider, the click id the partner
  receives (Impact subId1), where it went (partner link + host, plain site,
  review page, self-declared crawler, 429), where it began, country, src,
  creative, route, referring host, user agent; no IP or visitor id. Vercel's
  request log keeps one day, the ledger only counts. `report:sponsors`
  matches it to Impact by click id: on Dec 18 every Impact click was one of
  our /go hits, and ~10 forwarded browser hits never reached Impact (the
  browser did not complete the hop); 218 of 274 /go/western-union hits that
  day were Meta's crawler (`meta-externalagent`), never forwarded.
- **Every visit and click keeps its source.** Ledger landings are counted by
  origin (`src:<utm_x | referring host | direct>`), and /go links from
  outside by origin (`held`/`fwd:direct` … `:<src tag | utm_x | referring host
  | none>`); `report:people` prints both tables. Server click events carry the
  browser's GA4 `session_id` (`sid`, beside `cid`, from AiSourceInjector), so
  GA4 attaches them to the visit and its channel: without it every server
  click event from 2026-12-12 to 12-17 was "Unassigned" (23 of 23). "Direct"
  (82% of GA4 sessions, Nov 20–Dec 17) means no referrer was sent — apps, AI
  chat apps, bookmarks, typed links — so links we publish always carry `src`
  (llms, ai_api, extension …). An outside hit whose origin is a src tag we
  print on our own pages (`partner_page-end:swift-codes/hong-kong`) is our
  link's address requested without a click stamp: opened directly, or tapped
  before the page's script ran. Our links send no referrer, so only Vercel's
  request logs (`vercel logs requests`, one day kept) tell which; 2026-12-18:
  nine such /go/wise hits came from China in 12 seconds while nobody in China
  had loaded that page. The report's `kind` column names these.
- **`genuine_click` is the click token; `onsite_click` is the click.** The
  token is fetched on pointerdown and misses most phone taps; `onsite_click`
  (click_id present, not a Continue) does not. Read on-site clicks from
  `onsite_click` (a custom dimension since 2026-12-18) or the ledger. The
  stamp is written on pointerdown and on the link's menu too, so "Open in new
  tab", "Copy link" and a long press carry it (a menu fires no click).
  A /go hit whose `src` is one of our page tags but has no stamp is that
  link's address requested on its own (see `report:people`'s `kind`).
- **GA4 Admin state, 2026-12-18** (read via Composio, which cannot write;
  the owner changed it in the GA4 UI the same day): "Page changes based on
  browser history events" OFF (it was ON, and a live check counted two
  page_views per soft navigation); event retention 14 months (it was 2, so
  older data kept disappearing); key events are purchase, provider_clicked,
  compare_search, quotes_viewed (not the set below); `outcome` reports from
  2026-12-12 only, `onsite_click` and `referer_host` from 2026-12-18.
  Registered dimensions: provider, traffic_source, corridor, is_bot, click_id,
  id_source, cta_source, genuine_click, placement, platform, ext_browser,
  ext_version, outcome, metric_rating, metric_name, onsite_click, referer_host.
- **Soft-navigation page views come only from `GA4PageviewTracker`**, keyed on
  the pathname (a query-only change is a page rewriting its own URL, e.g.
  /compare). Enhanced measurement "Page changes based on browser history
  events" stays OFF — with it on every soft navigation counted twice.
- **Key events:** `provider_clicked`, `compare_search`, `interstitial_continue`.
  `quotes_viewed` fires on render without a click (44% bots in Sep–Oct 2026);
  it is an event, not a key event.
- **Never send `source`, `medium`, `campaign` raw** (`forGa4()` renames them to
  `cta_*`) and never stamp `campaign_*` on hits: GA4 sets a session's source at
  its start and has its own AI Assistant channel. Server events that sent
  `source` raw before 2026-10-05 still colour returning visitors' direct
  sessions ("results", "guide_table") until ~Jan 2027.
- **Empty values are dropped** by `forGa4()` ("" and NaN would report as a value).
  A param GA4 should report needs an event-scoped custom dimension; they are
  not retroactive. `value` is GA4's monetary/Event value param: use it only for
  a number (`web_vitals`), never for a label.
- **GA4 runs only on sendmoneycompare.com** (GTAG_INLINE). Our own browsers:
  open any page once with `?smc_internal=1` (`=0` undoes) → `traffic_type=internal`,
  dropped by the "Internal Traffic" data filter.
- **Web Vitals:** `WebVitalsReporter` → `web_vitals` (`metric_name`,
  `metric_rating`, `value` = ms, CLS ×1000). Average = Event value ÷ Event count
  per `metric_name`. LCP/FCP/CLS events under those bare names come from other
  sites reusing our measurement id — filter reports to our hostname.
- **Reading GA4:** never quote totalUsers (server /go events mint users); judge
  on `provider_clicked`; exclude China/Singapore and sessions landing on /go/
  for anything dated before the 2026-10-11 deploy.

## Component Patterns

- **Client components** (`"use client"`): Header, ComparisonWidget, ComparisonTable, ProviderCard
- **Server components**: Everything else (Footer, Card, Container, PrimaryButton, etc.)
- Cards use `rounded-2xl` with subtle shadows. Buttons use `rounded-full`.
- External links: `target="_blank" rel="noopener noreferrer nofollow"`
- **A "compare" link continues the route the page prices.** When a page knows
  its route and amount (an IBAN country page, a rate pair, a guide's inline
  table), its compare links go to `compareHashHref(from, to, amount)`, never a
  bare `/send-money`, which resets to a geo default. Guide bodies get this from
  `routeBareCompareLinks()` (guide-quote-corridor route; business guides keep
  the bare link); IBAN surfaces read `ibanComparison()` in `src/lib/iban-comparison.ts`.
- **A comparison list shows 10 providers** (owner decision 2026-10-17). Rows
  past `COMPARISON_VISIBLE_ROWS` stay rendered — in the HTML on corridor pages,
  so crawlers and `check:corridor-sort` read the whole list — and CSS hides
  them until "Show N more providers" (`ProviderListCollapse`, event
  `comparison_expanded`). TapTap stays visible at its real rank when it ranks
  lower. Ask `collapsedProviders()` in `src/lib/comparison-cap.ts`; never
  shorten a list by filtering rows out (no quote is ever dropped).

## Git & Deployment

- **Author email**: All commits must use `akifhazarvi@yahoo.com` (GitHub-associated email). Other emails will block Vercel deployment on the Hobby plan.
- **No Co-Authored-By trailers** with non-GitHub emails.
- **Main branch** deploys directly to production. Code builds on every commit;
  scraped data builds **at most once per UTC day** (round-4 brief §0.4,
  2026-10-28: every deploy changed every asset URL Googlebot fetches, and the
  scrape commits made 4–7 a day). `vercel-ignore.sh` skips a data-only commit
  only when the last deployed commit (`VERCEL_GIT_PREVIOUS_SHA`) is in the clone
  and dated today in UTC; anything uncertain builds. Its history: it once skipped
  every data commit after the deploy hook was removed, and no scraped data
  reached production from Sep 18 to Sep 27 2026 — never skip data unless
  something provably deploys it. Scrapers still collect every 6 hours, so copy
  says quotes are "collected every 6 hours", never "refreshed/updated every 6
  hours". Skew Protection is off (`skewProtectionMaxAge: 0`, same day): its
  `?dpl=` changed every `/_next` URL per deploy. Push code once a day at most.
- **`tsx` is a pinned devDependency.** Until 2026-12-12 it was in no
  package.json, so every `npx tsx` in prebuild and CI downloaded the latest
  release: 4.23.16 was published at 22:22 UTC and its tarball 404'd a build
  84 seconds later. Bump it deliberately, never by `npx -y`.
- **GitHub Actions** workflow at `.github/workflows/scrape.yml` runs scrapers on schedule.

## Route Gating — read before writing any internal link

Most dynamic routes are **allowlisted**, and three of them set
`dynamicParams = false`, which means a URL outside the allowlist is a hard 404.
This is deliberate: the Mar 20 2026 scaled-content suppression followed shipping
200+ programmatic pages, and the June 2026 pruning collapsed the combinatorial
routes to allowlists. The guardrail is: **new combinatorial routes must be
allowlisted, not on-demand ISR.**

| Route | What renders | Outside it |
|-------|--------------|-----------|
| `/send-money/[corridor]` | Tier 1–2 (`corridor-tiers.ts`) + `RANKING_CORRIDOR_SLUGS`, minus `GONE_CORRIDOR_SLUGS`, inside `CORRIDOR_PAGE_ALLOWLIST` (frozen 2026-10-03) | **404** (`dynamicParams=false`) |
| `/compare/[slug]` | `EDITORIAL_COMPARE_SLUGS` + `SITEMAP_COMPARISON_SLUGS` | **404** (`dynamicParams=false`) |
| `/exchange-rates/history/[pair]` | `KEEP_HISTORY_PAIRS` ∩ pairs with ≥2 days of data | **404** (`dynamicParams=false`) |
| `/companies/[slug]` | `providers` (16 curated) | `notFound()` |
| `/guides/[slug]` | all built; indexable per `guideIsIndexable()` | renders, `noindex` |
| `/exchange-rates/[pair]` | `KEPT_RATE_PAIR_SLUGS` prerendered; retired pairs 301 to their own rate history or 410 (`gone-rate-pairs.ts`) | renders on demand |
| `/iban/[slug]`, `/swift-codes/[country]`, `/banks/[slug]`, `/business/[slug]` | their data list | `notFound()` |

**Never interpolate a slug into an internal href.** Ask `src/lib/route-map.ts`
(`corridorPageRenders`, `comparePageHref`, `rateHistoryHref`,
`companyPageRenders`, …) and drop the link when the answer is no. Scraped
`providerSlug` values are the usual trap — they are slugified bank names from
the Wise-comparison feed (`bnp-paribas`, `z-rcher-kantonalbank`) with no page
and no logo behind them. The 2026-09-02 audit found 5,526 internal links into
404s, 410s and redirects from exactly this mistake.

Provider **logos** have the same rule: `providerLogo(slug, explicit?)` from
`src/lib/provider-logo.ts`, never `` `/logos/${slug}.png` ``. Next's image
optimizer answers a missing source with HTTP 400.

## Indexing Model

Three signals must agree for every page: **sitemap membership, robots meta, and
canonical**. Disagreement between them is what the May 8 2026 deindex (500
indexed → 31) was traced to, and every cleanup since has been an instance of it.

- **Submitted (`sitemap.ts`) ⇒ indexable and self-canonical.** A sitemap entry
  is a recommendation to index; submitting a `noindex` URL, a 404, or one that
  canonicalises elsewhere is a contradiction. Enforced by `check:indexing`.
- **Not submitted ⇒ usually `noindex`.** The exceptions are declared:
  `INDEXED_IBAN_SLUGS` and `INDEXED_SWIFT_SLUGS` in `seo-indexing.ts` are
  deliberately broader than the sitemap (Bing earners Google ignores).
  `/compare-money-transfer` 301s to `/compare` since 2026-10-28 (round-4
  brief §2.2; it used to render with a canonical to `/compare`).
- **The largest exception is Tier 1 corridors, and it is deliberate.** ~362
  `/send-money/*` pages are `index, follow` while absent from the sitemap. (Until
  2026-10-08 `/send-money` linked all 436; owner decision with the round-3 brief
  §4.4: the hub's static HTML links only Google-eligible pages —
  `getRouteDirectory()` in `src/lib/send-money-hub.ts`, from the eligibility
  manifest, capped at 22 links in demand order so the page stays ≤80 unique
  links — and every other route is reached through its comparison form.)
  This looks like the "sitemap=no,
  robots=index" contradiction and is not: Tier 1 means editorial or 5+ providers
  quoting the route, i.e. a genuinely comparative page. Gating these on the
  demand allowlist was tried and reverted — it cut indexable corridors 1,176 → 100
  and suppressed 827 pages that earn their place on data richness rather than on
  already having been found. Read `shouldNoindex()` in `corridor-tiers.ts` before
  concluding those pages are a bug; the reasoning is there,
  and it is the same chicken-and-egg argument that governs guide promotion.
- **Reviewed routes override the duplication gate (2026-09-24).**
  `src/data/reviewed-indexable-routes.ts` holds the 234 URLs the round-2
  freelance technical-SEO brief opened, plus (2026-09-26) Bolivia and the
  indexable targets of brief URLs that 301 into a same-pair page — a brief URL
  must not end on a noindex page; owner decision that the brief outranks
  the 2026-09-20 measured-duplication gate for these paths.
  `routeIsIndexable()` admits them, so robots meta, `X-Robots-Tag` (which now
  mirrors `routeIsIndexable()` exactly — no extra family rules in middleware)
  and sitemap membership agree. URLs in the brief that are 301/404/410 were
  deliberately left out.
- **Footer IBAN/SWIFT pages are indexable, unsubmitted (2026-09-26).** The
  17 IBAN and 5 SWIFT pages in `src/data/footer-reference-links.ts` (read by
  both `Footer.tsx` and `routeIsIndexable()`) were reopened as Bing earners
  after their templates were de-duplicated. They stay out of the sitemap —
  IBAN/SWIFT are the documented broader-than-sitemap families.
- **Indexing is decided per search engine (2026-09-27, round-3 brief).**
  Google indexes 1 of ~8,700 known URLs; Bing earns. `routeIsIndexable()` is
  the Google gate. `googleIndexable()` = the gate minus `GOOGLE_HIDDEN_*`
  (`/companies/*`, `/compare/*`, `/banks/*` children + no-demand duplicates);
  `bingIndexable()` = the gate plus `BING_DEMAND_ROUTES` (evidenced Bing
  earners the Sep 20 gate had noindexed — Bing clicks fell 33% the week
  after). Lists in `src/data/search-engine-routes.ts`. A Bing-only page serves
  `robots: index` + `googlebot: noindex` in meta AND `X-Robots-Tag: googlebot:
  noindex` (both from `robotsFor()`/`xRobotsTagFor()`). sitemap.xml is the
  Bing sitemap; `sitemap-google.xml` is the `googleIndexable()` subset and the
  one submitted in GSC. `check:indexing` enforces both and that the header is
  never stricter than the meta. Before adding a Bing earner, measure it: many
  corridor/compare allowlist pages are currency twins that raise other pages'
  duplicate share.
- **Sitemap membership is gated on demand data, not judgement** — Bing
  Webmaster Tools (≥5 impressions/90d) post-deindex, since the site wins on
  Bing/AI assistants and Google is the failing channel. Allowlists live in
  `src/lib/sitemap-allowlists.ts` and are mechanical.
- **A ranking URL must never 404, 410, or serve noindex.**
  `ranking-corridors.ts` is the rescue list; `check:ranking` asserts those URLs
  answer 200 *with* an `<h1>` and without `noindex` — status alone is not
  enough, since a content-free 200 shell is a soft 404.

## SEO Conventions

- Every page exports `metadata` via the Next.js Metadata API, with a canonical
  from `getAlternates()`.
- **Never hand-type a figure a dataset already knows.** Cost, markup, rate and
  coverage numbers go through the `{{TOKEN}}` renderer in `ratings-tokens.ts`
  (guides, business pages) or `site-stats.ts` / the indices (components), so
  prose cannot drift from the data beneath it. `check:assets` fails the build on
  an unresolved `{{`. Report measured markups as **medians** — the mean is
  distorted by corridors where our own benchmark is unreliable (USD→NGN reads
  −3.16%), which is enough to misdescribe a provider.
- **`<title>` is not the `<h1>`.** Use `seoTitle(h1, explicit?)` or
  `fitTitle([...candidates])` from `src/lib/seo-title.ts`: titles cap at 70
  characters and must differ from the on-page headline. Hand-written titles go
  in `metaTitle` on the post/page data. A derived title must keep the
  headline's search words (rule 18).
- **Descriptions cap at 160 characters.** Wrap the metadata `description` in
  `seoDescription(text, explicit?)` — it cuts at the last sentence that still
  uses most of the budget, else the last word, so the snippet ends where we
  choose rather than where the SERP truncates. Templated descriptions are
  length-checked by `check:assets` at their longest real values.
- **Every page needs an `og:image`.** A route that defines its own
  `openGraph` object replaces the inherited one and silently drops the
  file-based image, so spread `DEFAULT_OG_IMAGES` from `@/lib/i18n-metadata`
  into any `openGraph` that has no more specific image.
- **A page that ranks providers may only rank ones we hold data for.** If an
  entry earns its place on something we do not measure (account features, cash
  network reach), say so inline where it is ranked — `check:rankings` accepts an
  explicit disclosure and fails a silent one. It found two: SoFi ranked #1 at
  "9.8/10" and OnePay #4, on a page titled "Ranked by Cost", neither present in
  any dataset. No code on this site produces a `N/10` score; do not write one.
- **A citation must resolve, and must substantiate the specific claim.** A
  regulator's homepage next to a fee figure is not a source. `check:sources`
  found 11 dead citations in one sweep, four on a page promoted to indexable the
  same day. A host answering 403 or refusing HEAD is *not* evidence a page is
  dead — Revolut 403s every path including nonexistent ones — so verify with GET
  before removing anything.
- **`nofollow` is for paid, untrusted and UGC links only.** Citations to
  regulators, central banks, multilateral bodies and the press are followed —
  they are the outbound-citation signal that supports E-E-A-T on YMYL finance
  content. Providers we compare or monetise, the banks we review, and vendor
  utility pages keep it.
- JSON-LD: `FinancialService`/`BankOrCreditUnion`/`LocalBusiness` are
  LocalBusiness subclasses and **require an address** — use `Service` for what
  this site does, and reserve `FinancialService` for provider entities on their
  own page, where `headquarters` exists. `SoftwareApplication`/`WebApplication`
  require an `aggregateRating`; without an honest one, use `WebPage` or
  `WebAPI`. Reference a node declared elsewhere by `@id` rather than re-typing
  a name-only copy.
- **One licence: CC BY 4.0** — content, Dataset `license` fields and API output
  alike (owner decision, 2026-09-29). /research and six Dataset schemas said
  CC BY-NC-SA while /for-ai said CC BY; NC deters the commercial newsrooms and
  AI companies we want citing the data. `check:claims` fails on any NC/SA/ND.
- Affiliate links (`/go`, `/out`) carry `rel="nofollow sponsored"` and are
  disallowed in robots.txt. Internal links to our own pages never carry
  `nofollow` — it does not conserve PageRank, it just drops the edge.
- **Every submitted URL needs at least one internal link.** A hub indexes its
  own children (`/send-money`, `/guides`, `/news` each carry a crawlable
  index scoped by the same predicates the sitemap uses). A URL reachable only
  from sitemap.xml gives a crawler no path to it and no signal of its place in
  the site.
- Client components serialise every prop into the page HTML. Project data to
  the fields the component renders before crossing the boundary; passing
  `blogPosts` to the guides grid put 2.38 MB of article HTML into `/guides`.

## Scraper Architecture & Failure Patterns

### Scraper Types
- **API scrapers** (`scrape.yml`, every 6h): `scrape-ofx`, `scrape-instarem`,
  `scrape-xe` (mid-market), `scrape-taptapsend` (partner key), `scrape-wise-direct`,
  `scrape-wise-comparison`, `scrape-remitly` (calculator default method; what
  the calculator leaves unanswered is priced through Remitly's partner Pricing
  API, secret `REMITLY_PRICES_API_KEY`, for that same method), `scrape-pandaremit`, `scrape-skyremit`,
  `scrape-lemfi`, `scrape-remitroutes`, `scrape-gulf` (Gulf senders:
  Western Union SA/AE/KW/BH, e& money, Al Ansari — rate-only operators need a
  published fee in `PUBLISHED_FEES` or they are not shown),
  `scrape-western-union` (2026-12-18, owner: US and Canadian senders from
  WU's own price catalog, the Gulf endpoint with client WUCOM/WWEB. The ranked
  row is bank deposit paid from a bank account, the price the feeds showed:
  US ACH `AC`, Canada Interac e-Transfer `IR`, then Plaid `PA`. Cash pickup
  goes to `western-union-cash-pickup.json`, deliberately not `*-quotes.json`,
  so it is never ranked and never in history: `src/lib/cash-pickup.ts` prints
  it as a labelled line under WU's row (corridor pages, and /send-money via a
  `cashPickup` field /api/quotes adds; ProviderCard reads the client-safe
  `cash-pickup-line.ts`) and `{{CASH_PICKUP:slug:FROM:TO:AMOUNT}}`,
  only at an amount the catalog priced (fees are tiered: never interpolated),
  only while as fresh as the ranked rows, priced like the row beside it (its
  markup vs the collection mid, applied to the same live or build rate),
  bank-funded AND debit-card price, because they differ (US→GBP $1,000
  cash: 0.7659 vs 0.7084). A `pricing_context` flag other than `S` is skipped
  as a possible promotion. First run vs the feeds: 68 of 76 rows equal; WU's
  own CAD→USD price ($0.99 at 0.6893, Interac) and USD→ARS fee ($46.99) were
  what the feeds missed), `scrape-nala`
  (2026-12-14: NALA's public rate feed, its own rates plus its readings of
  competitors' sites. **No fee**, and NALA publishes none, so every row is
  `feePublished: false` → unranked `rate-only`, printed "Fee not published",
  amount before any fee. `generateQuotes()` lists these rows only with
  `{ rateOnly: true }`, which only /send-money, the corridor page's main list
  and the converter pass; counts, guides, articles and the v1 APIs never see
  them. Written to `nala-rates.json`, not `*-quotes.json`, so history and
  leaders never count them. Once NALA's fees are known, add them in the
  scraper and drop the flag for its own rows: they rank as tier 1)
- **Cheerio**: `scrape-exiap` (JSON-LD); `scrape-ace` works but is disabled in CI
  (403 from datacenter IPs)
- **Removed from CI:** `scrape-unplex` (2026-11-10). Runners were refused from
  2026-11-07 while home connections still got all 8 corridors, and Unplex has been
  hidden from every listing and comparison since 2026-09-04
  (`HIDDEN_PROVIDER_SLUGS`). `unplex-quotes.json` stays `[]`.
- **Instarem is hidden while its service is suspended** (2026-12-07). Instarem
  stopped all services on 2026-12-03 ("irregular activity"), but the Wise
  comparison and RemitRoutes feeds kept quoting it, so it ranked first on 36
  corridors with a Send button that led to a maintenance page. `scrape-instarem`
  still runs; `check-scrape-health` treats its file as a known outage (a warning,
  not a failure) until 2027-01-07 (`KNOWN_OUTAGES`), and warns the first run it
  returns rows. To restore it: drop `"instarem"` from `HIDDEN_PROVIDER_SLUGS`,
  re-add `/companies/instarem` to `HUB_CHILD_LINKS`, delete the outage entry,
  set `until` (its last suspended day) on its `SUSPENDED_PROVIDERS` entry
  (`src/data/suspended-providers.ts`), never delete it: the entry drives the
  one-line "suspended its service" note on guides that name it, and its window
  keeps the feeds' post-suspension rows out of history (`quotedWhileSuspended`
  in aggregate-history.ts, the weekend-markup and first-transfer studies; owner
  2026-12-18: "Best payout day INSTAREM (9 December 2026)" printed a price
  nobody could pay), and
  decide whether it returns to /guides/best-apps-to-send-money-abroad-2027,
  /guides/how-to-choose-the-right-money-transfer-app (taken out 2026-12-13) and
  the six guide slots that said "Suspended in December 2026". Owner, 2026-12-18:
  those slots went to Western Union (best-money-transfer-apps, wire-transfer-guide,
  the USA→India and expat app lists, both India guides; InstaPoints left the
  promo guide). The sections use data tokens, cite WU's own site for its reach,
  and carry `{{SPONSOR_NOTE:western-union}}` (the disclosure; empty once the
  term ends). `{{SPONSOR_OFFER:…}}` prints the offer, never on a route where WU's
  quoted fee is already $0. Instarem returning does not undo them: weigh it as a
  new entry.
- **Playwright** (`scrape-browsers.yml`, daily): `scrape-monito` (4 shards),
  `scrape-xoom`, `scrape-ria` (browser auth, then API); `scrape-reviews` +
  `scrape-app-ratings` in `scrape-reviews.yml`

Verified field semantics per provider (which field is the promo, which is all-in)
are in the scrapers' own comments — read them before "fixing" a parse.

### Common Failure Modes (from git history)
1. **Page closing race condition** — Playwright `page.close()` called while navigation is in-flight. Fix: wrap close in try-catch or use `page.isClosed()` guard. (See: WU scraper fix `5acc13c`)
2. **Selector changes** — Provider redesigns their calculator UI. Fix: update CSS selectors, check for multiple fallback selectors.
3. **Timeout on CI** — GitHub Actions runners are slower than local. Fix: increase `NAV_TIMEOUT` and step `timeout-minutes`. (See: `2c15989`)
4. **Cookie/consent overlays** — Blocking interaction with calculator. Fix: `dismissOverlays()` helper in `scripts/lib/browser.ts`.
5. **Rate limiting** — Too many requests too fast. Fix: `jitteredDelay()` between corridor iterations.
6. **API response format changes** — Provider changes their JSON schema. Fix: check response shape before parsing.
7. **Orphaned scrapers** — GitHub's step `timeout-minutes` kills the bash wrapper but
   not the `npx → tsx → node` child, which keeps writing its file later; on
   2026-09-26 one rewrote its output mid-`git pull` and aborted the commit. Every
   scraper step runs under `timeout -k 15s <N>s` (30s inside the step cap), and
   `pkill -f scripts/scrape-` runs before the tail steps. Keep both.
8. **Green checks that hide failures** — `continue-on-error` reports a killed scraper
   as success (Remitly and RemitRoutes timed out on 7 of 8 runs unnoticed). Judge
   scrapers by output: the `Scrape health` step (`scripts/check-scrape-health.ts`)
   fails the run, after the commit, when a file wasn't rewritten, came back empty
   or lost >50% of its rows.
9. **Promo rates stored as the rate** — Ria `amountTo`, Xoom `FIRST_TIME_RATE`
   entries, Unplex `BlendedRate`, CompareRemit (removed). The comparison rate is
   the standard rate; promos go in `firstTimeRate`. A provider beating mid-market
   on a free-floating currency is a promo until proven otherwise.
10. **Total cost stored as a fee** — RemitRoutes `totalFeePercent` and Exiap
    `feesAndCommissionsSpecification` are fee + margin vs mid; stored next to the
    provider's own marked-up rate they charged the margin twice. Check a raw
    response: does fee% equal markup%, or does the page publish a mid?
11. **Empty output** — `writeOutput` (and Xoom's writer) keep the previous file on a
    0-quote run; the merge layer's 72h stale gate expires it and the health step
    flags it. Don't reintroduce an unconditional overwrite.
12. **A fee shape the parser ignores** — TapTap sends tiered (`tiers`) AND flat
    (`{ type: "standard", flatFee }`) schedules; until 2026-09-29 the scraper read
    only tiers, so 38 pairs stored a $0 fee (USD→INR: $1.99, 2% of history's $100
    reference) and TapTap "led" USD/CAD/GBP/EUR→INR and USD→THB on payouts it
    never made. Old rows are restated from `TAPTAP_FLAT_FEES` in
    `quote-integrity.ts`; an unreadable schedule now logs `WARN` in CI. A `fee: 0`
    from a provider that publishes fees is a parse gap until a raw response says
    otherwise.
13. **A placeholder stored as a quote** — `scrape-wise-direct`'s last-resort
    fallback wrote the mid-market rate with a $0 fee whenever Wise returned no
    quote. Every Gulf "Wise" row (AED/SAR/KWD/QAR/OMR/BHD, 76 rows) was one, so
    Saudi→India showed Wise at 0% / $0 although Wise rejects SAR as a source
    (HTTP 422) and offers AED only from a Wise balance. Removed 2026-10-03;
    `PLACEHOLDER_SOURCES` in `quote-integrity.ts` quarantines old rows live and
    in history. A scraper records nothing when the provider gives no quote. Before
    adding a sender country, probe the provider's own API for it: on 2026-10-03
    Remitly answered only from the UAE, Ria "Country not available" for every
    Gulf state, and XE serves senders in the EU, UK, US, CA, AU and NZ only.
14. **Amounts are in the sending currency** — `SEND_AMOUNTS` (100, 1,000) is
    ₹1,000 ($11) on an INR route. `sendAmountsFor(currency)` in
    `scripts/lib/browser.ts` adds the ~$1,000 equivalent for currencies where
    1,000 units is under $500 (AED 3,700). Keep 100 in every scraper's set:
    `aggregate-history.ts` keeps only the 100-unit row, so OFX (500/1,000) and
    SkyRemit (500+) are absent from history, leaders and the consistency index.
15. **A provider with nowhere to go** — `getAffiliateUrl()` sends a slug with no
    entry in `affiliateLinks` to our own `/send-money`. Until 2026-10-06, 32
    scraped slugs did (LemFi on 90 routes), so the review page's "Continue to
    LemFi" landed back on our comparison. Add the provider's own site (or an
    alias to an existing entry) when a scraper starts quoting it; the Scrape
    health step fails the run until you do.
16. **A dead operator inside a shared file** — `scrape-gulf` (and TapTap's
    fallback) carry an operator's previous rows forward when it returns
    nothing, so the file is rewritten and its row count holds. e& money
    returned 0 quotes from 2026-10-29 to 2026-12-13 with every run green: e&
    began answering any request whose `Accept` includes `text/html` with a 302
    to the page, and `get()` sent `application/json, text/html`. The health
    step now warns when a provider's newest row is >72h behind its file
    (quarantined, shown nowhere) and fails past 7 days; a `<file>#<slug>`
    entry in `KNOWN_OUTAGES` excuses a provider that is down at its end.

### Shared Browser Utilities (`scripts/lib/browser.ts`)
All Playwright scrapers import from this shared library: `setupBrowserContext`, `dismissOverlays`, `fillAmountInput`, `withRetry`, `delay`, `jitteredDelay`, `writeOutput`, `parseNumber`.

### Debugging Scrapers
- Run a single scraper locally: `npx tsx scripts/scrape-<provider>.ts`
- Check GitHub Actions: `gh run list --workflow=scrape.yml --limit=3`
- All scrapers use `continue-on-error: true` in CI — one failure won't block
  others, which is why the step status means nothing: read the **Scrape health**
  table in the run summary
- Output goes to `src/data/scraped/<provider>-quotes.json`
- Use `/scrape-debug` command to check data freshness across all scrapers

## Custom Commands

- `/save-session` — Save structured session notes for future context resumption
- `/scrape-debug` — Check health of all scraped data files (staleness, counts, integrity)
- `/deploy-check` — Pre-push validation (build, lint, author email, secrets, types)

## Important Files

- `src/data/providers.ts` — Provider interface, 16 hardcoded providers, currencies list
- `src/lib/quotes-engine.ts` — `generateQuotes()`, the rows every comparison table shows
- `src/lib/quote-integrity.ts` — quarantine rules and `PARALLEL_RATE_CURRENCIES` (each entry cites its evidence)
- `src/lib/unified-quotes.ts` — Quote merging, source priority, Trustpilot index
- `src/lib/route-map.ts` — **does this internal URL render?** Ask before linking
- `src/lib/provider-logo.ts` — logo resolution against files that exist
- `src/lib/seo-title.ts` — `<title>` construction (70-char cap, distinct from `<h1>`)
- `src/lib/page-headings.ts` — page-specific wording for headings a template repeats
- `src/lib/sitemap-allowlists.ts` — what gets submitted, gated on Bing/GSC demand
- `src/lib/seo-indexing.ts` — which families stay indexable beyond the sitemap
- `src/lib/affiliate.ts` — Affiliate link generation (`getGoUrl()`)
- `next.config.ts` — Security headers, image config, `/comparison` -> `/compare` redirect
- `public/sw.js` + `src/components/pwa/` + `src/lib/pwa.ts` — installed app: worker, install flow, offline notice
