# Main-page UI and provider conversion audit — 13 December 2026

The audit covers 24 representative pages across the site's main page families, at 320, 390, 768, 1024 and 1440px, in light and dark themes. It combines rendered-page checks, screenshot review, built-site link checks and browser tests of provider attribution. It does not claim a conversion lift or inspect every generated article visually.

## Findings and changes

| Finding | Change | Impact |
| --- | --- | --- |
| A sponsored impression could consume its deduplication key before analytics consent, then never be counted after consent. | Gate observation and deduplication on current consent; re-observe when permission changes. | Visible sponsored placements can be measured after consent without replaying earlier views. |
| The spotlight observer tested intersection but not its stated 50% threshold. Tall cards were also difficult to measure on phones. | Require half of the action area to be visible. | A consistent, reachable exposure definition. |
| Seeing a partner-grid heading counted all providers, including cards below the viewport. Impression and click sources differed. | Observe each provider's actions separately; use the same `partner_<placement>:<page>` attribution for views, reviews, comparisons and outbound clicks. | Per-provider exposure and click-through reporting become comparable. |
| Repeated activations reused an enriched affiliate URL's click ID; middle-clicks skipped enrichment and client tracking. | Refresh the click ID on each new choice and handle middle-clicks on shared ProviderLink and delegated article links. Preserve the original ID/token when confirming a choice on the review page. Remove optional attribution from reused links after consent withdrawal. | Distinct choices are identifiable and confirmations reconcile with their original choice; browser-native navigation remains intact. |
| Seven provider-detail CTAs on `/business/compare` lacked source attribution. | Use ProviderLink and `business_provider_details`. | Review the detail-card funnel separately from business tool results. |
| TapTap's generic action said “Get TapTap Send”; its disclosure described signup-only compensation. | Use “Check TapTap Send rates,” with amount context when available, and general commission disclosure plus final-rate/delivery guidance. | Clearer expectations before the provider handoff. |
| Several sponsorship labels, disclosures and review links were only 10–11px. | Increase these to 12–14px; give spotlight review links a 44px target; enlarge article date/disclosure text. | More legible commercial context and secondary actions. |
| Floating TapTap reading offers could remain above an open modal or currency picker. | Suppress while a dialog or ARIA modal is open; watch dialog state changes. | Keep the visitor's active task clear. |
| Converter controls overflowed at 320px. | Let the control row wrap and move the recipient amount onto its own mobile row. | Controls and amounts remain accessible on narrow screens. |
| The comparison corridor table and matchup-link grid exceeded the 320px viewport; absolutely positioned screen-reader labels escaped the scroll region after hydration. | Allow containers to shrink, explicitly define one mobile grid column, and provide a positioned, labelled, keyboard-focusable table scroll region. | Preserve readable numeric columns and accessible labels without horizontal page overflow. |

## Coverage

| Journey | Audited routes |
| --- | --- |
| Compare and choose | `/`, `/send-money`, `/send-money/usa-to-pakistan`, `/compare` |
| Provider discovery | `/companies`, `/companies/taptap-send`, `/companies/wise` |
| Editorial to comparison/provider | `/guides`, `/guides/cheapest-way-to-send-money-internationally`, `/guides/best-day-to-send-money-abroad`, `/news`, `/research` |
| Rates and utilities | `/exchange-rates`, `/currency-converter`, `/tools`, `/iban`, `/swift-codes` |
| Other main journeys | `/business`, `/business/compare`, `/banks`, `/travel`, `/developers`, `/about`, `/contact` |

The first rendered pass returned 200 on all 24 routes, with one H1 per page, no JavaScript exceptions, no broken local fragment links and no affiliate links missing sponsored/nofollow attributes. It identified the two narrow-screen overflow issues and seven unattributed business-detail links above. The final pass and verification outcomes are recorded below.

## Continuous checks

The existing production-deployment E2E workflow now also runs `scripts/audit-ui.mjs` and uploads its JSON and screenshots for 14 days. It fails for missing pages, JavaScript errors, horizontal document overflow, missing/multiple H1s, empty links, broken local fragments, or affiliate links without attribution/disclosure attributes. The new provider-measurement tests run in the existing desktop/mobile Playwright suite. No new scheduled task or deployment was created.

To reproduce locally, use an isolated build and **localhost for both server and browser**:

```sh
SMC_BUILD_DIR=.next-audit npx next build
SMC_BUILD_DIR=.next-audit npx next start --hostname localhost -p 3213
E2E_BASE_URL=http://localhost:3213 node scripts/audit-ui.mjs
E2E_BASE_URL=http://localhost:3213 npx playwright test e2e/provider-measurement.spec.ts
SMC_BUILD_DIR=.next-audit npx tsx scripts/check-links.ts
SMC_BUILD_DIR=.next-audit npx tsx scripts/check-link-eligibility.ts
```

The browser audit blocks external requests, affiliate destinations and analytics. Click tests prevent navigation and mock click tokens. Screenshot files and JSON are local evidence under `browser/`, not committed assets. Currency-provider APIs and third-party widgets are not audited for uptime by this isolated run.

## Measure after release

Use `provider_cross_sell_viewed` as the exposure denominator and `provider_clicked` as the outbound action, joined on placement source and provider. GA4 calls the source parameter `cta_source`; Vercel retains `source`. Grid impressions now contain one provider per event, so annotate the release date and do not compare the old combined-provider event count directly with the new count.

Track TapTap clicks per exposed session, all-provider clicks per comparison session, guide-to-comparison visits, review visits, and qualified server redirects. Segment by device, entry page and acquisition channel. Compare matching weekdays and traffic mixes; changing placement alone does not establish a lift. Affiliate-network accepted clicks or completed transfers remain separate from client events and server redirect counts.

No production acquisition report or affiliate-network reconciliation was reviewed. These should supply the baseline for the next measured iteration. Context-menu “open link” can bypass DOM click handlers; server-side redirect reporting remains important. Manually implemented provider controls outside ProviderLink should be reviewed separately for middle-click coverage.

## Consent follow-up

The user also requested clearer consent and better acceptance measurement. A read-only query of the existing operational counters for 16 November–13 December (UTC daily buckets; 13 December partial) returned 914 displays, 47 accepts, 77 declines and zero settings updates. That is 37.9% acceptance among 124 recorded decisions, and 13.6 decision actions per 100 displays. These are not unique-person rates: repeated displays, separate visits and custom choices affect interpretation. The old counter incorrectly included replay-only choices in rejections.

The revised notice explains the improvement purpose and session replay in plain language, increases body text to 14px, preserves equally styled accept/decline controls, and adds a direct **Analytics only** choice. It says that choices do not change rates or access, and can be changed later. Existing regional behavior and Global Privacy Control remain unchanged.

Operational counters now distinguish settings opened, settings reopened/closed, first choices (all / analytics / replay / neither), and later updates. Notice exposure is counted after rendering in a visible tab. Counters continue to omit visitor IDs, cookies, page URLs and referrers; the endpoint only accepts the fixed action names. The reporting script shows analytics acceptance and replay acceptance separately among the new detailed decisions. No pre-consent browsing-event queue is introduced.

Measure the new choice mix after release, including analytics-only selections. Compare matching weekdays and document changes in traffic mix; these aggregate consent counters do not identify country or device for a choice. This change does not guarantee more acceptance. The detailed counters begin at release and cannot reconstruct historical choices.

Read the aggregate report with `node --env-file=.env.local scripts/report-consent-metrics.mjs`. It is read-only and uses the existing counter-store integration.

## Verification

- Final responsive audit: 24 pages × five viewport widths × two themes = 240 passing layouts. All pages returned 200 with one H1, no JavaScript exceptions, no horizontal document overflow, no empty links/broken local fragments, and no missing provider attribution or sponsored-link attributes. Intentionally scrollable tables and topic lists remain scrollable inside their own containers.
- Final isolated production build, including TypeScript and static generation, passed.
- Consent browser suite: 18 passed across desktop and Android, including a 320×568 viewport, equal accept/decline treatment, analytics-only consent, privacy signals, withdrawal and anonymous counter payloads.
- Provider measurement browser suite: 12 passed across desktop and Android, including consent-delayed impressions, source parity, repeat/middle clicks, withdrawn identifiers and review-confirmation ID/token preservation.
- Consent unit suite: 15 passed. Existing placement and affiliate-prefill suite: 7 passed.
- Built-site link checks: 51,362 internal links across 642 rendered routes resolve. No affiliate links lack sponsored/nofollow attributes; no direct links bypass a tracked provider route. Eligibility/link-support checks pass across 640 canonical pages.
- Changed tracking/consent modules and their tests pass ESLint. The converter file has seven pre-existing React hook lint errors and six warnings, reproduced from `HEAD`; the responsive edit does not add to those. A pre-existing unused-disable warning remains in the business comparison page.
- Existing generated-data edits and concurrent workspace changes were preserved. Nothing was deployed or pushed.
