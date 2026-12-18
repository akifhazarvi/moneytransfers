import { requestAnalyticsAllowed } from "@/lib/consent";
import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { getGeoDefaults } from "./data/geo-corridors";
import { xRobotsTagFor } from "./lib/seo-indexing";
import { GTAG_INLINE_SHA256, THEME_INLINE_SHA256 } from "./lib/inline-scripts";
// The build-time manifest, never ./lib/gone-corridors: that module counts
// providers in every scraped quote file (a 6.9 MB middleware bundle until
// 2026-10-29, re-merged by every new instance).
import { corridorPageRenders } from "./lib/corridor-render-manifest";
import { GONE, retiredAnswer } from "./lib/retired-urls";

const intlMiddleware = createMiddleware(routing);

// UA-BASED ACCESS BLOCKING REMOVED 2026-09-20, deliberately.
//
// A SPAM_UA_PATTERNS list stood here and returned 403 at the edge for
// dataforseo, zoominfo, dotbot, mj12bot, headless browsers and script clients
// (curl/, wget/, python-requests). It is gone: the site now serves 200 to
// every user agent.
//
// WHY IT WENT
// The list only ever stopped clients that self-identify honestly. Verified
// 2026-09-20: a request with the invented UA "MyCustomAuditCrawler/1.0" and
// one identifying as Screaming Frog both returned 200, while `curl` and
// `dataforseo` got 403 — so anyone scraping with intent walked through by
// setting one flag, and what the list actually caught was our own debugging
// and third-party auditors. It produced two phantom "sitewide 403 on core
// navigation" P0 reports in three days (Sep 18 and Sep 20), each costing a
// real investigation, because `curl -I` is the first command in every audit
// runbook.
//
// WHAT REPLACED IT
// Nothing at the edge. Bot exclusion stays where it does not risk a false
// 403 on a crawler: the GA4 client-side guard in lib/inline-scripts.ts, which
// disables tracking on the headless fingerprint, plus the offline scoring in
// the analytics pipeline. Access and measurement are separate concerns, and
// only measurement needed the filter — `provider_clicked` integrity was the
// original motivation (see 721fd0c4a).
//
// THE TRADE ACCEPTED: data brokers that did identify honestly (DataForSEO,
// ZoomInfo) can now crawl freely. That is bandwidth and resale we no longer
// refuse. Re-adding a narrow list for those specific brokers is the change to
// make if that becomes a problem — not a blanket UA filter.

// Legitimate bots to ALLOW (search engines + AI crawlers + social preview crawlers)
// STILL LOAD-BEARING after the block removal: isLegitBot() below gates
// geo-cookie setting, because a Set-Cookie forces `Cache-Control: private,
// max-age=0` on the HTML — the uncacheable response that contributed to the
// May 2026 deindex. Do not delete this list with the blocking code.
const ALLOWED_BOTS = [
  "googlebot", "bingbot", "yandexbot", "duckduckbot", "baiduspider",
  "applebot", "chatgpt-user", "gptbot", "oai-searchbot",
  "perplexitybot", "claudebot", "anthropic-ai", "ccbot", "cohere-ai",
  // Added 2026-09-19. These seven reached the site only by falling through the
  // heuristics below — they were never named, so they took the human path and
  // received the 5 geo/consent Set-Cookie headers, which forces
  // `Cache-Control: private, max-age=0` on the HTML. That uncacheable variant
  // is the same signal implicated in the May 2026 deindex, and these are the
  // crawlers behind the site's best-converting channel.
  //
  // "applebot-extended" and "google-extended" are training-corpus opt-out
  // agents rather than fetchers, but they are named here for the same reason:
  // whatever arrives should be classified deliberately, not by fallback.
  "claude-searchbot", "claude-user", "perplexity-user",
  "google-extended", "applebot-extended", "duckassistbot",
  "mistralai-user", "amazonbot",
  "semrushbot", "ahrefsbot",
  "bytespider", "facebookexternalhit", "facebookcatalog", "meta-externalagent",
  "twitterbot", "linkedinbot", "whatsapp", "telegrambot", "discordbot",
  "slackbot", "slack-imgproxy", "redditbot", "pinterest",
  "skypeuripreview", "viber", "line-poker",
  "slurp", "ia_archiver", "archive.org_bot",
  "vercel-edge-functions", "vercel",
];

// True for any known legitimate crawler (search engines, AI bots, social
// preview fetchers). These clients never return cookies, so setting geo
// cookies on their response is pointless AND harmful: a Set-Cookie forces
// Next.js to mark the HTML `Cache-Control: private, max-age=0` (uncacheable),
// the exact no-store signal that contributed to the May 2026 deindex. Because
// a crawler is always cookieless, the "only set when missing" guard below
// never short-circuits for it — every crawl got the uncacheable variant.
// Gating cookie-setting on `!isLegitBot` lets crawlers receive the clean,
// cacheable response.
function isLegitBot(request: NextRequest): boolean {
  const ua = (request.headers.get("user-agent") || "").toLowerCase();
  return !!ua && ALLOWED_BOTS.some((bot) => ua.includes(bot));
}

// isSpamBot() removed 2026-09-20 with the blocking rule it fed — see the note
// at the top of this file. Two of its checks are worth recording, because they
// are the ones a future re-add would most likely reintroduce as bugs:
//
//  - `ua.length < 10` blocked empty and short UAs. Legitimate short ones exist
//    ("WhatsApp/2.x"), which is why the allow list had to be consulted first.
//  - A forged-Chrome heuristic (chrome/ without safari/) combined with a
//    missing HTML Accept header. An earlier, softer version of this one
//    false-positive-blocked EU privacy browsers, and Vercel logs showed steady
//    EU traffic GA4 never recorded because middleware 403'd before render.
//
// Any future filtering belongs in measurement, not access.

// Locale prefixes we used to support but have since killed. 90 days of GSC
// data (Jan 28 → Apr 24, 2026) showed 0 clicks across /es/ + /pt/ and 2 clicks
// from /fr/ across 390 URLs and 3,182 impressions — Google was burying them at
// position 50–90 because the chrome was translated but the body stayed in
// English.
//
// We initially returned 410 Gone (retired 2026-04-27), but 3 weeks later GSC
// still showed ~100 impressions/28d on these URLs with several ranking at
// position 1–10. The 410 text body ("see English version at /iban/austria")
// was giving Google a redirect hint without the redirect's strength, so the
// URLs persisted. Switched to 301 — a definitive "URL moved" signal that
// Google processes in 1–2 weeks and consolidates ranking equity onto the
// English URL.
// English is permanently unprefixed too. Consolidate old /en URLs with a
// permanent redirect instead of next-intl's temporary prefix removal.
const KILLED_LOCALE_PREFIXES = /^\/(en|es|fr|pt)(\/|$)/;

// A retired URL still answers 410 (rule 15), but people reach these from old
// links and AI citations (72 retired corridors held ~3,470 Copilot citations in
// Nov 2026), and a bare "Gone" left them nowhere to go. The body names no
// replacement page: a page-specific pointer reads to Google as a weak redirect
// hint (see KILLED_LOCALE_PREFIXES), so it offers only the comparison and hubs.
const GONE_HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page retired | SendMoneyCompare</title></head><body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#202124;background:#fff"><main style="max-width:560px;margin:0 auto;padding:64px 24px;line-height:1.6"><p style="margin:0 0 8px;font-size:14px;color:#5f6368">SendMoneyCompare</p><h1 style="margin:0 0 12px;font-size:28px;line-height:1.25">This page has been retired</h1><p style="margin:0 0 24px;color:#5f6368">It is no longer published. You can still compare what providers charge on your route today.</p><p style="margin:0;display:flex;flex-wrap:wrap;gap:12px"><a href="/send-money" style="display:inline-block;padding:10px 20px;border-radius:999px;background:#1a73e8;color:#fff;text-decoration:none;font-weight:600">Compare money transfers</a><a href="/guides" style="display:inline-block;padding:10px 20px;border-radius:999px;border:1px solid #dadce0;color:#202124;text-decoration:none">Read our guides</a><a href="/" style="display:inline-block;padding:10px 20px;color:#1a73e8">Home</a></p></main></body></html>`;

function gone(): NextResponse {
  return new NextResponse(GONE_HTML, {
    status: 410,
    headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}

export default function middleware(request: NextRequest) {
  // Redirect www to non-www (canonical domain)
  const host = request.headers.get("host") || "";
  if (host.startsWith("www.")) {
    const url = request.nextUrl.clone();
    url.host = host.replace(/^www\./, "");
    url.port = "";
    return NextResponse.redirect(url, 301);
  }

  // Production also answers on its *.vercel.app alias, and until 2026-10-28
  // moneytransferscmparison.vercel.app served every page with `index, follow`
  // (round-4 brief D4: a copy on another host can make the primary domain look
  // like the duplicate). One 301 to the same path on the primary domain.
  // Previews keep their hosts (VERCEL_ENV=preview, behind Vercel
  // Authentication); /api and assets are outside the matcher.
  if (process.env.VERCEL_ENV === "production" && host.endsWith(".vercel.app")) {
    return NextResponse.redirect(new URL(request.nextUrl.pathname + request.nextUrl.search, "https://sendmoneycompare.com"), 301);
  }

  // Retired URLs answer in ONE response: 410, or a single 301 to a live page
  // with the same intent. Round-3 freelance brief §3.2 (2026-10-08) found
  // locale URLs that 301'd into a second redirect (chain) or into a 410/404
  // (dead end); resolving the English path here first makes both impossible.
  // Must run BEFORE intlMiddleware so next-intl never sees a locale prefix.
  const path0 = request.nextUrl.pathname;
  if (KILLED_LOCALE_PREFIXES.test(path0)) {
    const english = path0.replace(KILLED_LOCALE_PREFIXES, "/");
    const answer = retiredAnswer(english);
    // A locale corridor whose English page does not render would 301 into a
    // 404 (/fr/send-money/hong-kong-to-nigeria did): 410 it instead.
    const corridor = english.match(/^\/send-money\/([a-z0-9-]+)$/);
    if (answer === GONE || (!answer && corridor && !corridorPageRenders(corridor[1]))) return gone();
    const url = request.nextUrl.clone();
    url.pathname = answer ?? english;
    return NextResponse.redirect(url, 301);
  }
  const answer = retiredAnswer(path0);
  if (answer === GONE) return gone();
  if (answer) {
    const url = request.nextUrl.clone();
    url.pathname = answer;
    return NextResponse.redirect(url, 301);
  }

  // No UA-based 403 here any more (removed 2026-09-20 — see the note at the
  // top of this file). Every user agent now gets the same response.
  //
  // Worth keeping in mind if blocking is ever reinstated: the refusal must send
  // `Cache-Control: no-store` and `Vary: User-Agent`. next.config.ts applies
  // `public, max-age=3600, s-maxage=3600` to every non-asset path, and that
  // catch-all landed on the 403 too, telling shared caches they could store a
  // refusal that varied on nothing. Vercel never did (verified 2026-09-18:
  // blocked UA 403s while Googlebot got 200 in the same second), but one
  // intermediary behaving differently would have served Googlebot a sitewide
  // 403 — the outage that audit thought it had found.

  const response = intlMiddleware(request);

  // X-Robots-Tag for routes we noindex in page metadata. Sending this as an
  // HTTP header lets Googlebot drop the URL from indexing without rendering
  // the full HTML — recovers crawl budget that was being burned on ~3k
  // noindex'd locale variants and non-priority IBAN/SWIFT pages.
  // Mirrors the metadata logic in:
  //   - [locale]/{compare,news,guides,exchange-rates,business,companies}/...
  //   - non-allowlisted iban/[slug] and swift-codes/[country]
  const path = request.nextUrl.pathname;
  // Per-engine since 2026-09-27: Bing-only pages get `googlebot: noindex`.
  const robotsHeader = xRobotsTagFor(path);
  if (robotsHeader) {
    response.headers.set("X-Robots-Tag", robotsHeader);
  }

  // CSP uses SHA-256 hashes for the two inline scripts in [locale]/layout.tsx
  // (gtag init + theme init). Hashes are static, so the layout no longer
  // needs to read `headers()` for a per-request nonce — and that removal is
  // what lets every page render statically and pick up the
  // `stale-while-revalidate=300` Cache-Control from next.config.ts. Per-
  // request nonces forced dynamic rendering, which auto-injected
  // `no-store, must-revalidate` and contributed to the May 2026 deindex.
  //
  // The hash list MUST stay in sync with the inline script bodies in
  // src/lib/inline-scripts.ts — scripts/check-inline-script-hashes.ts
  // enforces this at build time.
  const csp = [
    `default-src 'self'`,
    // Next.js App Router emits per-page inline streaming RSC hydration
    // scripts (<script>self.__next_f.push(...)) whose content varies per
    // page and per render. Static SHA-256 hashes cannot cover them, and
    // per-request nonces would force dynamic rendering (Cache-Control:
    // no-store), which contributed to the May 2026 deindex.
    //
    // 'strict-dynamic' + hashes was attempted but contradictory: per the
    // CSP3 spec, the presence of hashes/nonces makes the browser ignore
    // 'unsafe-inline', re-blocking the dynamic RSC scripts. The only
    // working policy that keeps static rendering is 'unsafe-inline'
    // alone (no hashes, no 'strict-dynamic').
    //
    // Crawlers don't execute scripts under CSP, so 'unsafe-inline' has
    // no SEO impact. The remaining XSS risk is mitigated by React's
    // default escaping (we only use dangerouslySetInnerHTML for known
    // static content) and by the rest of the CSP (no inline event
    // handlers via attribute, no eval, strict frame-ancestors, etc).
    // Google AdSense (adsbygoogle.js, loaded in app/layout.tsx) pulls ad
    // creatives and tag scripts from pagead2.googlesyndication.com and
    // *.googlesyndication.com. Without these, the CSP blocks the AdSense
    // bootstrap script and no ads render. adtrafficquality.google is
    // AdSense's SODAR ad-fraud/quality verifier that runs after ads load.
    // Microsoft Clarity (session recordings/heatmaps): the inline loader runs
    // under 'unsafe-inline'; it injects an external tag script from
    // www.clarity.ms (script-src) that beacons to *.clarity.ms (connect-src)
    // and drops a 1x1 pixel (img-src). All three families are allowlisted.
    // Clarity also runs an ID sync that loads c.clarity.ms -> c.bing.com/c.gif
    // (the MUID handshake that lets Clarity join a session to a Bing identity).
    // The redirect target is checked against img-src in its own right, so
    // *.clarity.ms alone blocked it; c.bing.com must be listed explicitly.
    // Western Union's Impact view pixel (SponsorImpression) loads from its
    // program domain and passes through Impact's browser sync, www.ojrq.net.
    // The footer FoundrList badge is an SVG from foundrlist.com/api/badge.
    `script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.google-analytics.com https://va.vercel-scripts.com https://widget.trustpilot.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://partner.googleadservices.com https://tpc.googlesyndication.com https://*.adtrafficquality.google https://www.clarity.ms https://*.clarity.ms`,
    // 'unsafe-inline' required for style-src: React/Next.js uses inline style props
    // for dynamic values (colors, positions, backgrounds). This is the standard for
    // React apps — Next.js App Router does not support nonce-based inline styles.
    // See: https://csp.withgoogle.com/ and https://nextjs.org/docs/app/api-reference/config/next-config-js/headers#content-security-policy
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: https://logo.clearbit.com https://flagcdn.com https://cdn.brandfetch.io https://hatscripts.github.io https://www.google.com https://*.trustpilot.com https://img.youtube.com https://i.ytimg.com https://*.googlesyndication.com https://*.g.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.clarity.ms https://c.bing.com https://westernunionfinancial.sjv.io https://www.ojrq.net https://foundrlist.com`,
    // GA4 routes EU/UK hits to region-specific collection endpoints
    // (region1.google-analytics.com etc) for data residency, NOT to
    // www.google-analytics.com. The narrow www-only allowlist silently
    // CSP-blocked every UK/EU /g/collect request ("Refused to connect"),
    // which is why all UK/EU sessions were missing from GA4 while US
    // traffic recorded fine. Wildcard both GA hostname families.
    // csi.gstatic.com is Google's CSI (Client-Side Instrumentation) beacon used
    // by AdSense + GA RUM. Without it allowlisted the browser blocks the beacon
    // ("violates connect-src"), which disrupts measurement payloads — same
    // failure class as the UK/EU GA gap above, different host. Wildcard gstatic.
    `connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.gstatic.com https://vitals.vercel-insights.com https://open.er-api.com https://cdn.jsdelivr.net https://www.floatrates.com https://latest.currency-api.pages.dev https://widget.trustpilot.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.g.doubleclick.net https://*.google.com https://*.adtrafficquality.google https://*.clarity.ms`,
    `font-src 'self'`,
    // Installed app: the service worker (/sw.js) and the web app manifest.
    // Both already fell back to default-src 'self'; named so a future
    // tightening of default-src cannot silently disable install and offline.
    `worker-src 'self'`,
    `manifest-src 'self'`,
    `frame-src https://widget.trustpilot.com https://www.youtube-nocookie.com https://www.youtube.com https://*.googlesyndication.com https://*.g.doubleclick.net https://www.google.com https://*.adtrafficquality.google`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
    `upgrade-insecure-requests`,
    `report-uri /api/csp-report`,
    `report-to csp-endpoint`,
  ].join("; ");
  response.headers.set("Content-Security-Policy", csp);
  // CSP violation reporting — violations are logged to /api/csp-report for visibility
  response.headers.set(
    "Report-To",
    JSON.stringify({ group: "csp-endpoint", max_age: 86400, endpoints: [{ url: "/api/csp-report" }] }),
  );

  // Set geo widget cookies from Vercel's IP country header.
  // geo-currency    — "from" currency for the comparison widget
  // geo-default-to  — "to" currency (diaspora-aware for receiver countries)
  // geo-default-amount — default transfer amount in fromCurrency
  // All three are set together on first visit so the widget hydrates correctly.
  const country = request.headers.get("x-vercel-ip-country") || "";

  // Legitimate crawlers must receive a cacheable response. Any Set-Cookie below
  // would mark the HTML uncacheable (`private, max-age=0`) — the deindex
  // signal. Bots never send cookies back and don't need widget/consent state,
  // so skip all cookie writes for them. Real users still get geo cookies.
  const isBot = isLegitBot(request);

  // Write all three geo cookies atomically — always together so the widget
  // never hydrates with a partial set (e.g. geo-currency present but
  // geo-default-to missing due to selective cookie clearing).
  const hasAllGeoCookies =
    request.cookies.get("geo-currency") &&
    request.cookies.get("geo-default-to") &&
    request.cookies.get("geo-default-amount");
  if (!isBot && !hasAllGeoCookies) {
    const { fromCurrency, toCurrency, defaultAmount } = getGeoDefaults(country);
    const cookieOpts = { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax" as const };
    response.cookies.set("geo-currency",       fromCurrency,          cookieOpts);
    response.cookies.set("geo-default-to",     toCurrency,            cookieOpts);
    response.cookies.set("geo-default-amount", String(defaultAmount),  cookieOpts);
  }

  // Set geo-country only when missing — NOT on every request. Setting a
  // cookie on the response forces Next.js to mark the HTML uncacheable
  // (Cache-Control: no-store), the exact signal that contributed to the
  // May 2026 deindex. An unconditional refresh here (added in bf46ae49 to
  // keep consent's country "current") silently reintroduced no-store on
  // every page. The country only feeds the consent banner's EU/non-EU
  // defaults; consent now uses worldwide opt-in, not this cached country. Avoid uncaching
  // every page. Once all four geo cookies are present, this response
  // stays cacheable.
  if (!isBot && !request.cookies.get("geo-country")) {
    response.cookies.set("geo-country", country || "US", {
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
      sameSite: "lax",
    });
  }

  // Stable analytics IDs require explicit permission, including on redirects.
  if (!isBot && requestAnalyticsAllowed(request) && !request.cookies.get("smc_vid")) {
    response.cookies.set("smc_vid", crypto.randomUUID(), {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  // Match all pathnames except those starting with:
  // - api (API routes)
  // - _next (Next.js internals)
  // - _vercel (Vercel internals)
  // - files with extensions (static files like .ico, .svg, .png, etc.)
  matcher: ["/((?!api|_next|_vercel|opengraph-image|twitter-image|.*\\..*).*)"],
};
