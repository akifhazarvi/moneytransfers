import { analyticsAllowed } from "@/lib/consent";
/**
 * Event taxonomy for SendMoneyCompare.
 *
 * Dual-sink: every event fires to (1) GA4 via gtag for funnels/audiences,
 * and (2) Vercel Analytics via `track()` for the ops dashboard.
 *
 * Conventions:
 * - Event names are snake_case, lowercase, verb-noun order.
 * - Every property is lowercase snake_case.
 * - Conversion events ALWAYS include `source` (which surface drove it) so
 *   we can attribute back to: results, sticky_cta, bot, exit_intent, form,
 *   corridor_page, homepage, etc. It reaches GA4 as `cta_source` — `source` is
 *   reserved there for traffic attribution (see GA4_ATTRIBUTION_PARAMS below);
 *   Vercel Analytics still receives it as `source`.
 * - Corridor values are hyphen-joined "USD-INR" so GA4 regex filtering works.
 *
 * Both analytics sinks require explicit analytics permission. Events before
 * consent are discarded, never buffered for later replay.
 */

import { track as vercelTrack } from "@vercel/analytics";
import { deviceOs, displayMode } from "@/lib/pwa";
import { forGa4 } from "@/lib/ga4-params";
import { sendActivity } from "@/lib/live-activity-beacon";

type EventParams = Record<string, string | number | boolean | undefined>;

// GA4 re-keys `source` & co. to `cta_source` & co.: see src/lib/ga4-params.ts.

function gtagEvent(name: string, params?: EventParams) {
  if (!analyticsAllowed()) return;
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", name, forGa4(params));
  }
}

/**
 * Fire an event to BOTH GA4 and Vercel Analytics. This is the default for
 * every meaningful interaction so the two tools stay at parity.
 *
 * The ONLY events kept GA4-only (via gtagEvent) are the genuinely high-volume
 * ones — scroll_depth and web_vitals — where mirroring to Vercel
 * adds cost/noise on the Pro event quota without analytical value. Everything
 * a person deliberately does goes dual.
 */
function dual(name: string, params?: EventParams) {
  if (!analyticsAllowed()) return;
  gtagEvent(name, params);
  // Vercel Analytics doesn't accept undefined values — strip them.
  const cleaned: Record<string, string | number | boolean | null> = {};
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) cleaned[k] = v;
    }
  }
  // Usage from the installed app. GA4 already stamps display_mode on every hit
  // (GTAG_INLINE); Vercel has no global params, so events fired inside the app
  // carry it here. Browser events are left as they were.
  const mode = displayMode();
  if (mode !== "browser" && cleaned.display_mode === undefined) cleaned.display_mode = mode;
  // Vercel's track() calls window.va only if it exists, and <Analytics/>
  // creates it in an effect that runs after the page's own (LazyAnalytics sits
  // after {children} in the layout). An event fired on mount was dropped:
  // go_review_shown reached GA4 on every review page and Vercel on none. Seed
  // the same queue inject() would; the script replays it once it loads.
  if (typeof window !== "undefined" && !window.va) {
    window.va = (...params) => {
      (window.vaq ??= []).push(params);
    };
  }
  try {
    vercelTrack(name, cleaned);
  } catch {
    // vercelTrack can throw if called SSR — safe to swallow
  }
}

const corridor = (from: string, to: string) => `${from}-${to}`.toUpperCase();

// ═════════════════════════════════════════════════════════════════
// STEP 1 — Comparison funnel (acquisition → intent → affiliate click)
// ═════════════════════════════════════════════════════════════════

/**
 * The people ledger's comparison count (src/lib/people-ledger.ts, via
 * /api/tally): no id, no cookie, so it needs no consent and counts every
 * person, as TrafficTally does for page views. One count per distinct
 * pair + amount in a row, so a submit after an edit is not counted twice.
 */
let lastLedgerCompare = "";
function ledgerCompared(from: string, to: string, amount: number) {
  if (typeof window === "undefined" || navigator.webdriver) return;
  const key = `${from}-${to}-${amount}`;
  if (key === lastLedgerCompare) return;
  lastLedgerCompare = key;
  void fetch("/api/tally", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer", keepalive: true,
    headers: { "Content-Type": "application/json" }, body: JSON.stringify({ step: "compared" }),
  }).catch(() => {});
}

/** User submits the comparison widget */
export function trackCompareSearch(from: string, to: string, amount: number) {
  ledgerCompared(from, to, amount);
  dual("compare_search", { from, to, amount, corridor: corridor(from, to), display_mode: displayMode() });
  sendActivity({ t: "compared", from, to, amount });
}

/**
 * The reader changed the pair or amount on /send-money and got new prices
 * without pressing Compare: the page re-prices as they edit, so most never
 * press it, and compare_search alone missed them (71 people pressed Compare in
 * the 28 days to 2026-12-17, 193 were shown quotes). Its own event, so the
 * compare_search key-event series stays comparable; the people ledger counts
 * both as "compared".
 */
export function trackCompareEdited(from: string, to: string, amount: number) {
  ledgerCompared(from, to, amount);
  dual("compare_edited", { from, to, amount, corridor: corridor(from, to), display_mode: displayMode() });
}

/** Quote results rendered with N providers */
export function trackQuotesViewed(from: string, to: string, providerCount: number, amount?: number) {
  dual("quotes_viewed", { from, to, provider_count: providerCount, corridor: corridor(from, to), display_mode: displayMode() });
  sendActivity({ t: "compared", from, to, amount });
}

/** User expands a provider card */
export function trackProviderExpanded(provider: string, rank: number, corridorStr: string) {
  dual("provider_expanded", { provider, rank, corridor: corridorStr });
}

/** "Show N more providers" — a comparison list opened past its top 10 (src/lib/comparison-cap.ts). */
export function trackComparisonExpanded(placement: string, corridorStr: string, hiddenCount: number) {
  dual("comparison_expanded", { placement, corridor: corridorStr, hidden_count: hiddenCount });
}

/** User clicks "Send with [Provider]" — PRIMARY CONVERSION
 *
 * Fires the client-side engagement event. The /go/ redirect that follows also
 * fires `provider_clicked_server` (different event name) so the two sinks
 * don't conflate. Dedup unique-session counts in GA4 Explorations / BigQuery,
 * not at emit time — keeps the raw signal recoverable. */
export function trackProviderClicked(provider: string, corridorStr: string, rank: number, source?: string) {
  dual("provider_clicked", { provider, corridor: corridorStr, rank, source: source || "results", display_mode: displayMode() });
  const [from, to] = corridorStr.toUpperCase().split(/[-_]/);
  sendActivity({ t: "chose", provider, from, to });
}

/** Partner placements are measured separately from ranked quote results.
 *
 * One view per placement per page view. ConversionImpression re-subscribes its
 * observer whenever the corridor changes, so a reader editing the /send-money
 * form counted a fresh "view" per edit: 198 events from 21 users there in the
 * 28 days to 2026-12-12, ~9 each. The set resets when the pathname changes
 * (soft navigation), not on a query-only change. */
const crossSellSeen = new Set<string>();
let crossSellPath = "";
export function trackCrossSellViewed(source: string, placement: string, providers: string, corridor: string) {
  // A discarded event must not consume the impression's deduplication key.
  if (!analyticsAllowed()) return;
  if (typeof window !== "undefined") {
    const path = window.location.pathname;
    if (path !== crossSellPath) {
      crossSellSeen.clear();
      crossSellPath = path;
    }
    const key = `${source}|${placement}|${providers}`;
    if (crossSellSeen.has(key)) return;
    crossSellSeen.add(key);
  }
  dual("provider_cross_sell_viewed", { source, placement, providers, corridor });
}

export function trackCrossSellNavigation(action: "review" | "compare", source: string, placement: string, provider: string, corridor: string) {
  dual("provider_cross_sell_navigation", { action, source, placement, provider, corridor });
}

/** User applies a filter. `filter_value`, not `value`: GA4 reads `value` as the
 * event's monetary value (the Event value metric), and these are labels. */
export function trackFilterApplied(filterType: string, value: string) {
  dual("filter_applied", { filter_type: filterType, filter_value: value });
}

/** User changes the sort order */
export function trackSortChanged(sortBy: string) {
  dual("sort_changed", { sort_by: sortBy });
}

/** User selects two providers for side-by-side compare */
export function trackCompareSelected(providerA: string, providerB: string, corridorStr: string) {
  dual("compare_selected", { provider_a: providerA, provider_b: providerB, corridor: corridorStr });
}

/** User swaps from/to currencies */
export function trackCurrencySwapped(from: string, to: string) {
  dual("currency_swapped", { from, to });
}

// ═════════════════════════════════════════════════════════════════
// STEP 2 — Sticky CTA (corridor page scroll engagement)
// ═════════════════════════════════════════════════════════════════

/** Sticky best-provider bar became visible (user scrolled past threshold) */
export function trackStickyCtaShown(provider: string, corridorStr: string) {
  dual("sticky_cta_shown", { provider, corridor: corridorStr });
}

/** User clicked the sticky CTA (conversion via sticky surface) */
export function trackStickyCtaClicked(provider: string, corridorStr: string, savingsAmount?: number) {
  dual("sticky_cta_clicked", {
    provider,
    corridor: corridorStr,
    source: "sticky_cta",
    savings_amount: savingsAmount,
  });
}

/** User dismissed the sticky bar */
export function trackStickyCtaDismissed(corridorStr: string) {
  dual("sticky_cta_dismissed", { corridor: corridorStr });
}

// ═════════════════════════════════════════════════════════════════
// Content engagement (informational — GA4 only)
// ═════════════════════════════════════════════════════════════════

/**
 * The inline quote widget on a guide reached the viewport. This is the
 * DENOMINATOR for guide conversion — provider_clicked on a guide was previously
 * a number with nothing to divide by. Separate from `quotes_viewed` on purpose:
 * that one is a Key Event and must keep meaning "used the comparison table".
 */
export function trackInlineQuotesViewed(slug: string, from: string, to: string, providerCount: number) {
  dual("inline_quotes_viewed", { slug, corridor: corridor(from, to), provider_count: providerCount });
}

/** User visits a guide/review/news article */
export function trackContentView(contentType: string, slug: string) {
  dual("content_view", { content_type: contentType, slug });
}

/** User scrolls past depth threshold on content */
export function trackScrollDepth(slug: string, depth: number) {
  gtagEvent("scroll_depth", { slug, depth_percent: depth });
}

/**
 * One Core Web Vital from a real page load (WebVitalsReporter). GA4 only: one
 * event per metric per page load is too many for Vercel's custom-event quota,
 * and Speed Insights is Vercel's own channel for this. `value` is the metric
 * as an integer (milliseconds; CLS x1000, the convention Google's web-vitals
 * guide uses), so Event value / Event count is the average for each
 * metric_name; metric_rating (good | needs-improvement | poor) gives the
 * pass rate without a custom metric.
 */
export function trackWebVital(name: string, value: number, rating: string, id: string, navigationType: string) {
  gtagEvent("web_vitals", {
    metric_name: name,
    metric_rating: rating,
    metric_id: id,
    navigation_type: navigationType,
    value: Math.round(name === "CLS" ? value * 1000 : value),
  });
}

/** User clicks the sidebar "Compare Rates →" CTA on a guide page */
export function trackGuideSidebarCTA(slug: string) {
  dual("guide_sidebar_cta_clicked", { slug, source: "guide_sidebar" });
}

/** User interacts with the freelancer-cost calculator (debounced once per settle) */
export function trackFreelancerCalcUsed(corridor: string, teamSize: number, avgUsd: number, annualLoss: number) {
  dual("freelancer_calc_used", { corridor, team_size: teamSize, avg_usd: avgUsd, annual_loss: Math.round(annualLoss), source: "freelancer_guide" });
}

/** User clicks the "Compare live rates" CTA from the freelancer calculator */
export function trackFreelancerCalcCTA(corridor: string, annualLoss: number) {
  dual("freelancer_calc_cta_clicked", { corridor, annual_loss: Math.round(annualLoss), source: "freelancer_calc" });
}

/** User clicks "Send with [Provider]" from the converter page */
export function trackConverterProviderClicked(provider: string, corridor: string, rank: number) {
  dual("provider_clicked", { provider, corridor, rank, source: "converter" });
}

/** User clicks "Compare providers" CTA row in the converter */
export function trackConverterCTAClicked(corridor: string, amount: number) {
  dual("converter_cta_clicked", { corridor, amount, source: "converter" });
}

/** User clicks "All <n> providers →" link in the InlineProviderQuotes widget */
export function trackSeeAllProviders(slug: string, corridor: string) {
  dual("see_all_providers_clicked", { slug, corridor, source: "inline_quotes_footer" });
}

/** User clicks "All <n> providers →" header link in the InlineProviderQuotes widget */
export function trackSeeAllProvidersHeader(slug: string, corridor: string) {
  dual("see_all_providers_clicked", { slug, corridor, source: "inline_quotes_header" });
}

// ═════════════════════════════════════════════════════════════════
// Live activity toast (src/components/live-activity/). `placement` names the
// page family; shown is counted once per page view (the first card). `kind`
// is what was clicked: a reader event ("compared", "chose"), a "rate" update
// or the 30-day "savings" line.
// ═════════════════════════════════════════════════════════════════

export function trackLiveActivityShown(placement: string) {
  dual("live_activity_shown", { placement });
}

export function trackLiveActivityClicked(placement: string, kind: string) {
  dual("live_activity_clicked", { placement, kind });
}

/** The × on a card: no more cards for the rest of the visit. */
export function trackLiveActivityDismissed(placement: string) {
  dual("live_activity_dismissed", { placement });
}

// ═════════════════════════════════════════════════════════════════
// Free tools (/tools/*) — calculators. `tool` names which calculator.
// ═════════════════════════════════════════════════════════════════

/** User interacts with a tool calculator (changes an input). */
export function trackToolUsed(tool: string, params?: EventParams) {
  dual("tool_used", { tool, ...params });
}

/** User clicks the tool's CTA into a live comparison. */
export function trackToolCTA(tool: string, params?: EventParams) {
  dual("tool_cta_clicked", { tool, ...params });
}

// ═════════════════════════════════════════════════════════════════
// Data API (/developers) — free keys since 2026-12-07; paid plans on a waitlist.
// Events renamed that day from api_waitlist_* (one start and no joins in Nov 15–Dec 7).
// Since 2026-12-13 the key is only emailed, so api_key_copied is gone; a
// "nothing arrived?" mailto counts as api_key_fallback (clicked).
// ═════════════════════════════════════════════════════════════════

/** A reader got a free Data API key. `plan` is the paid plan they picked ("free" = none), never the email. */
export function trackApiKeyCreated(plan: string, useCase: string, emailed: boolean) {
  dual("api_key_created", { plan, use_case: useCase, emailed });
}

/** First interaction with the key form — started vs created is the form's drop-off. */
export function trackApiKeyStarted() {
  dual("api_key_started");
}

/** Saving failed and the reader was offered the email fallback (`clicked` once they open it). */
export function trackApiKeyFallback(clicked: boolean) {
  dual("api_key_fallback", { clicked });
}

/** A reader ran the live demo on /developers. `status` is the HTTP status the demo got back. */
export function trackApiDemoRun(endpoint: string, status: number) {
  dual("api_demo_run", { endpoint, status });
}

// ═════════════════════════════════════════════════════════════════
// WhatsApp channel — follow/subscribe funnel. `source` names the surface
// the click came from (float button, footer, inline CTA) so we can see
// which placement drives the most channel follows.
// ═════════════════════════════════════════════════════════════════

/**
 * User clicks through to follow the WhatsApp channel. `method` records how they
 * were sent there, because the two paths convert very differently: on a phone
 * the link opens the WhatsApp app on the channel's Follow button, whereas on
 * desktop whatsapp.com/channel/* is largely a "Download WhatsApp" page, so
 * desktop visitors get a QR to scan instead.
 */
export function trackWhatsappFollow(
  source: string,
  method: "direct" | "qr_scan_prompt" | "desktop_web" = "direct",
) {
  dual("whatsapp_follow_clicked", { source, method });
}

/** Desktop visitor was shown the scan-to-follow QR instead of a dead link. */
export function trackWhatsappQrShown(source: string) {
  dual("whatsapp_qr_shown", { source });
}

/**
 * A WhatsApp CTA actually entered the viewport. Without this the follow rate
 * is unknowable — 4 follows out of an unknown denominator tells us nothing
 * about whether the problem is reach or copy. Fires at most once per surface
 * per page view.
 */
export function trackWhatsappImpression(source: string) {
  dual("whatsapp_cta_viewed", { source });
}

/** User dismissed the floating follow pill. High dismiss rate = wrong moment. */
export function trackWhatsappDismiss(source: string) {
  dual("whatsapp_cta_dismissed", { source });
}

// ═════════════════════════════════════════════════════════════════
// Installed app (PWA) — install funnel and usage. `surface` names where the
// install was offered (prompt, header, menu); `platform` is the install path
// from src/lib/pwa.ts (prompt, ios-safari, mac-safari, chromium, …).
// ═════════════════════════════════════════════════════════════════

/** The engagement-gated install prompt appeared. Denominator for the funnel. */
export function trackPwaPromptShown(platform: string, placement: string = "inline") {
  dual("pwa_install_prompt_shown", { platform, placement });
}

/** User asked to install from one of our surfaces. */
export function trackPwaInstallClicked(surface: string, platform: string) {
  dual("pwa_install_clicked", { surface, platform });
}

/** The browser's own install dialog was answered (Chromium only). */
export function trackPwaInstallOutcome(outcome: "accepted" | "dismissed", surface: string) {
  dual("pwa_install_outcome", { outcome, surface });
}

/** User closed our prompt without installing; it stays quiet for 30 days. */
export function trackPwaPromptDismissed(platform: string) {
  dual("pwa_install_prompt_dismissed", { platform });
}

/**
 * The app was installed. `install_method` says how we know:
 *  - "appinstalled": the browser said so (Chromium: desktop, Android)
 *  - "first_launch": the installed app opened for the first time on a device
 *    with no appinstalled on record — the only signal Safari (iOS, macOS)
 *    gives, since it never fires appinstalled.
 */
export function trackPwaInstalled(platform: string, installMethod: "appinstalled" | "first_launch" = "appinstalled") {
  dual("pwa_installed", { platform, install_method: installMethod, os: deviceOs() });
}

/**
 * A session started inside the installed app (display-mode standalone).
 * Once per session: the count of app sessions. Every other event in that
 * session also carries display_mode, so provider_clicked, page views and the
 * rest split by app vs browser.
 */
export function trackPwaLaunched(mode: string) {
  dual("pwa_launch", { display_mode: mode, os: deviceOs() });
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("set", "user_properties", { app_display_mode: mode });
  }
}

// ═════════════════════════════════════════════════════════════════
// Browser extension — offered before the app on desktop Chromium
// (src/lib/browser-extension.ts). `placement` names the surface (header, menu,
// footer, an <InstallSlot> placement, go_review); `platform` is the browser
// (chrome, edge, chromium). Store links also carry utm_medium=<placement> for
// the Chrome Web Store dashboard's install attribution.
// ═════════════════════════════════════════════════════════════════

/** An extension offer was seen (the in-flow banner or the review-page card). */
export function trackExtensionOfferShown(placement: string, platform: string) {
  dual("extension_offer_shown", { placement, platform });
}

/** The reader went to the store listing from one of our surfaces. */
export function trackExtensionOfferClicked(placement: string, platform: string) {
  dual("extension_offer_clicked", { placement, platform });
}

/** "Not now" on the in-flow offer; it shares the app offer's 30-day snooze. */
export function trackExtensionOfferDismissed(placement: string, platform: string) {
  dual("extension_offer_dismissed", { placement, platform });
}

/** The site saw the extension installed (1.0.1+), once a session. */
export function trackExtensionDetected(version: string) {
  dual("extension_detected", { version });
}

/** A store click from this browser was followed by an install. */
export function trackExtensionInstallConfirmed(placement: string) {
  dual("extension_install_confirmed", { placement });
}

// ═════════════════════════════════════════════════════════════════
// Welcome back — a return visit offered the visitor's last comparison.
// `kind` is how that search was made: "search" (they chose the pair or amount)
// or "page" (they read a corridor page). Shown − clicked − dismissed = ignored.
// ═════════════════════════════════════════════════════════════════

/** The offer appeared. `change` is the top payout against the visitor's last look. */
export function trackWelcomeBackShown(from: string, to: string, kind: string, daysSince: number, change: "up" | "down" | "same" | "none") {
  dual("welcome_back_shown", { corridor: corridor(from, to), kind, days_since: daysSince, change });
}

/** "compare" reopens the comparison; "new_search" starts another one. */
export function trackWelcomeBackClicked(from: string, to: string, action: "compare" | "new_search") {
  dual("welcome_back_clicked", { corridor: corridor(from, to), action });
}

/** Closed with × or Escape: that search is not offered again. */
export function trackWelcomeBackDismissed(from: string, to: string) {
  dual("welcome_back_dismissed", { corridor: corridor(from, to) });
}

// ═════════════════════════════════════════════════════════════════
// Review page — /go/<provider>/review, between a click and every provider but
// TapTap (src/lib/redirect-decision.ts). `partner` is what TapTap showed:
// "quote" (a like-for-like payout), "card" (no quote for the route) or "none"
// (TapTap does not send from this currency). `origin` is "on_site" when the
// click came from our pages (it carries click_id), "external" for a /go URL
// opened from elsewhere (AI answers, shared links).
// Both are also beaconed server-side (interstitial_impression,
// interstitial_continue), so the funnel holds without consent or with an ad
// blocker. On the page, the TapTap card counts provider_cross_sell_viewed, the
// WhatsApp card whatsapp_cta_viewed and the app card pwa_install_prompt_shown,
// all with source/placement "go_review".
// ═════════════════════════════════════════════════════════════════

export function trackGoReviewShown(provider: string, corridorStr: string, partner: "quote" | "card" | "none", origin: "on_site" | "external") {
  dual("go_review_shown", { provider, corridor: corridorStr, partner, origin });
}

export function trackGoReviewContinue(provider: string, corridorStr: string, origin: "on_site" | "external") {
  dual("go_review_continue", { provider, corridor: corridorStr, origin });
}

// ═════════════════════════════════════════════════════════════════
// Wrapped (/wrapped/<year>) — a finding shared or a headline copied
// ═════════════════════════════════════════════════════════════════

/** `card`: the finding's anchor id; `method`: native share sheet, or the link/headline copied. */
export function trackWrappedShare(card: string, method: "share" | "copy") {
  dual("wrapped_share", { card, method });
}
