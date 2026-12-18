import { countConsentMetric } from "@/lib/consent-metrics";
import { requestAnalyticsAllowed } from "@/lib/consent";
import { track as vercelServerTrack } from "@vercel/analytics/server";
import { gaServerEvent, type GeoHints } from "@/lib/ga4-server";

/**
 * Dual server-side sink for the provider-exit events (/go, /out).
 *
 * Server redirects carry no client GA/Vercel script, so both sinks must be
 * fed via their server APIs:
 *   - GA4 via Measurement Protocol (gaServerEvent)
 *   - Vercel Analytics via @vercel/analytics/server (now that we're on Pro,
 *     custom events actually record — on Hobby they were silently dropped).
 *
 * Firing both from one call keeps GA4 and Vercel at parity on the events that
 * matter most (affiliate_redirect, provider_clicked_server) and stops the two
 * from drifting apart over time.
 *
 * Both calls are fire-and-forget and individually guarded: a failure in one
 * sink never blocks the redirect or the other sink.
 *
 * A self-identifying crawler (`is_bot`) whose hit was not forwarded to a
 * provider is kept out of both sinks. Measurement Protocol events carry no
 * session, and a cookieless crawler gets a fresh client id per hit, so each one
 * became a new GA4 user: 20,188 of 62,494 "total users" in the 28 days to
 * 2026-10-02, none of them active. On Vercel they would be most of the metered
 * event volume (13,884 on 2026-10-01 alone). Any hit that reached a provider
 * (`outcome: "redirect"`, e.g. a false-positived human who pressed Continue)
 * still goes to both.
 *
 * The same holds for a tokenless hit that ends on the review page: it forwarded
 * nothing, and the review page counts the people among them itself
 * (`go_review_shown`, `interstitial_impression`). In the 28 days to 2026-12-12
 * these were ~47K of 59.5K affiliate_redirect events (genuine_click=0, outcome
 * interstitial), each a new GA4 user and a metered Vercel event, beside 62
 * genuine clicks. A real on-site click (valid token) and every forwarded hit
 * (TapTap's direct redirect, a pressed Continue) still go to both sinks.
 *
 * Vercel gets one event per redirect: provider_clicked_server repeats
 * affiliate_redirect's params, so it goes to GA4 only.
 *
 * Until 2026-10-06 Vercel recorded none of these. The SDK throws "No session
 * context found" without the request's headers (caught and logged inside it),
 * and it posts to VERCEL_URL — the deployment's own *.vercel.app host, which
 * answers 401 "Protected deployment" behind Vercel Authentication. Callers now
 * pass the request, and production posts to the custom domain, which is outside
 * that protection. Previews keep the default and stay unrecorded.
 */
const VERCEL_GA4_ONLY = new Set(["provider_clicked_server"]);

if (process.env.VERCEL_ENV === "production" && !process.env.VERCEL_WEB_ANALYTICS_ENDPOINT) {
  process.env.VERCEL_WEB_ANALYTICS_ENDPOINT = "https://sendmoneycompare.com/_vercel/insights/event";
}

export async function serverTrack(
  eventName: string,
  params: Record<string, string | number | boolean> = {},
  clientId?: string,
  geo?: GeoHints,
  request?: Request,
  /** The browser's GA4 session (`sid`), so the event keeps its visit's source. */
  session?: { id: string; engagementMs: number },
): Promise<void> {
  const unforwardedCrawler = params.is_bot === true && params.outcome !== "redirect";
  // Only the redirect routes send `outcome`; the review page's own beacons
  // (interstitial_impression / _continue) carry none and are never dropped here.
  // An on-site click (`onsite_click`: AiSourceInjector's click_id) is kept even
  // without a token: the token misses most phone taps, and until 2026-12-18
  // those taps on any provider but TapTap reached GA4 only if the reader also
  // engaged the review page.
  const onSite = params.onsite_click === true || params.genuine_click === true;
  const unforwardedTokenless = params.outcome !== undefined && params.outcome !== "redirect" && !onSite;
  if (unforwardedCrawler || unforwardedTokenless) return;
  // Preserve an aggregate operational total without creating a visitor profile.
  if (eventName === "affiliate_redirect" && params.outcome === "redirect" && params.genuine_click === true && params.is_bot !== true) {
    await countConsentMetric("qualified_redirect");
    if (params.source === "extension") await countConsentMetric("qualified_redirect_extension");
  }
  if (!requestAnalyticsAllowed(request)) return;

  // GA4 (Measurement Protocol) — already handles its own try/catch + env guard.
  void gaServerEvent(eventName, params, clientId, geo, request, session);

  if (VERCEL_GA4_ONLY.has(eventName) || !request) return;
  // Vercel Analytics (server). Its server track accepts only string/number/
  // boolean values, same as ours. Swallow any error so analytics never breaks
  // the request path.
  try {
    await vercelServerTrack(eventName, params, { request });
  } catch {
    // never let analytics failure affect the redirect
  }
}
