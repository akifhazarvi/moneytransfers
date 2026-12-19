import { requestAnalyticsAllowed } from "@/lib/consent";
import { after, NextResponse } from "next/server";
import { getAffiliateUrl, isValidProviderSlug, untrackedProviderUrl } from "@/lib/affiliate";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientIdFromCookie, sessionFromParam } from "@/lib/ga4-server";
import { serverTrack } from "@/lib/server-track";
import { ledgerRedirect, personFrom } from "@/lib/people-ledger";
import { destinationHost, logClick, type ClickLogEntry } from "@/lib/click-log";
import { classifyTrafficSource } from "@/lib/traffic-source";
import { verifyClickToken } from "@/lib/click-token";
import { decideRedirect, isOwnReferer, reviewPath } from "@/lib/redirect-decision";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const hitAt = Date.now();
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const { allowed } = checkRateLimit(ip);
  const { provider } = await params;

  if (!allowed) {
    // A hit we did not forward is logged too (src/lib/click-log.ts).
    after(() => logClick({
      t: hitAt, r: "go", p: provider.slice(0, 60), id: new URL(request.url).searchParams.get("click_id") || "", to: "limited", from: "outside",
      c: request.headers.get("x-vercel-ip-country") || undefined, ua: request.headers.get("user-agent") || "",
    }));
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  // Reject bare/garbage paths (e.g. crawlers hitting `/go/` with no provider)
  // BEFORE firing any GA event — an empty provider otherwise pollutes the
  // affiliate_redirect report with provider="" rows at the top of the list.
  // NOTE: only empties/malformed slugs are rejected — unknown-but-valid slugs
  // still redirect (via getAffiliateUrl's fallback), so real clicks survive.
  if (!isValidProviderSlug(provider)) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from") || undefined;
  const to = searchParams.get("to") || undefined;
  // A malformed ?amount= ("1,000", "abc") is NaN: it reached GA4 as null and
  // the partner URL as "NaN". Unparseable or non-positive means no amount.
  const amountParam = Number(searchParams.get("amount"));
  const amount = Number.isFinite(amountParam) && amountParam > 0 ? amountParam : undefined;
  const src = searchParams.get("src") || undefined; // source surface → Partnerize clickref
  const page = searchParams.get("page") || undefined; // provider page to land on (validated in affiliate.ts)
  const site = searchParams.get("site") || undefined; // which of the provider's sites that page is on (validated in affiliate.ts)
  const ad = searchParams.get("ad") || undefined; // a network creative id (validated against NETWORK_ADS in affiliate.ts)
  const aiSrc = searchParams.get("ai_src") || undefined; // AI platform that referred the session
  const referer = request.headers.get("referer") || "";
  const userAgent = request.headers.get("user-agent") || "";

  // Identity is available only after explicit analytics permission.
  const canTrack = requestAnalyticsAllowed(request);
  const cookieHeader = request.headers.get("cookie") || "";
  const existingVid = canTrack ? cookieHeader.match(/(?:^|;\s*)smc_vid=([^;]+)/)?.[1] : undefined;
  const gaCookie = canTrack ? cookieHeader.match(/(?:^|;\s*)_ga=([^;]+)/)?.[1] : undefined;
  const cidParam = canTrack ? searchParams.get("cid") : null;
  // The visit's GA4 session, so the server events keep its source (ga4-server.ts).
  const gaSession = canTrack ? sessionFromParam(searchParams.get("sid")) : undefined;

  const vid = canTrack ? existingVid || crypto.randomUUID() : "";
  const mintedVid = canTrack && !existingVid; // set the cookie on the response only if new
  const clientId = cidParam || vid || clientIdFromCookie(gaCookie);

  // How we identified this click — lets us MEASURE that the leak is closed
  // (share of "fabricated" should approach zero).
  const idSource = cidParam ? "cid" : existingVid ? "vid_cookie" : "vid_minted";
  const geo = {
    country: request.headers.get("x-vercel-ip-country") || undefined,
    region: request.headers.get("x-vercel-ip-country-region") || undefined,
    city: decodeURIComponent(request.headers.get("x-vercel-ip-city") || "") || undefined,
  };

  const corridor = from && to ? `${from}-${to}`.toUpperCase() : "";
  const source = src || "go_route";

  // Classify the referring channel (source label + conservative isBot from the
  // UA/Referer). ?ai_src= wins for source. This is channel attribution only —
  // the additive bot scorer and its Postgres behavioral axis were removed, so
  // `trafficSource.isBot` (self-identifying crawler UAs) is now the sole
  // automated-client signal feeding the redirect decision below.
  const trafficSource = classifyTrafficSource(userAgent, referer, aiSrc);

  // Per-click id from the on-site injector (TapTap-style billing proof + ties
  // the client provider_clicked to this server event). Absent on raw external
  // hits; mint one so every redirect is still individually identifiable.
  //
  // NOTE: `genuine_click` (below) — NOT the presence of click_id — is now the
  // truth of "was this a real on-site click", because we still mint a click_id
  // here for record-keeping even on bare hits. Downstream reports must gate
  // billable clicks on genuine_click / outcome, not on click_id existing.
  const clickId = searchParams.get("click_id") || `smc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  // --- Click binding: is this a genuine on-site click? -------------------
  // The signed token (?t=) is minted by /api/click-token only for a real click
  // on our own pages (AiSourceInjector). A pasted/scraped/AI-cited URL or a bot
  // has no valid token. This is the one certain signal. Tokenless hits now fall
  // back to the UA-based `trafficSource.isBot` only (the bot scorer is gone).
  // Which hits get the review page: decideRedirect in redirect-decision.ts.
  const tokenStatus = verifyClickToken(searchParams.get("t"), provider);
  // `?continue=1` is the explicit human confirmation from the review page's
  // Continue button — a real click on a real button. Honor it as a redirect
  // ALWAYS, even when the hit was flagged as a bot: otherwise a false-positived real
  // human is trapped on a dead Continue button (infinite loop). The review page
  // itself is the gate (a bare fetch that renders nothing never reaches this);
  // once a visitor has actually clicked Continue, we must let them through.
  const continued = searchParams.get("continue") === "1";
  // `h=1` is ReviewContinue's mark that a person pressed Continue; without it
  // or a valid token, a continue forwards to the plain site (redirect-decision.ts).
  // An on-site Send click: AiSourceInjector stamps click_id on every click on
  // our pages, synchronously, while the click token (genuine_click) is fetched
  // on pointerdown and misses most phone taps. A Continue is excluded: the
  // injector stamps one on review pages reached from elsewhere too.
  const onSiteClick = !continued && !!searchParams.get("click_id");
  const decision = decideRedirect({ provider, tokenStatus, isBot: trafficSource.isBot, continued, confirmed: searchParams.get("h") === "1", country: geo.country, sameSite: isOwnReferer(referer), onSiteClick });
  // A continued review becomes a real, forwarded redirect. Everything else
  // follows the decision.
  const outcome = decision.outcome;
  // Reported apart from "redirect", so unconfirmed continues never read as clicks.
  const reportedOutcome = decision.untracked ? "redirect_untracked" : outcome;
  const genuineClick = decision.genuineClick;
  const gated = decision.gated;

  // The people ledger (src/lib/people-ledger.ts): every hit by country, no
  // consent needed, counted after the response so the redirect never waits.
  after(() => ledgerRedirect({
    provider,
    country: geo.country,
    person: personFrom(request),
    isBot: trafficSource.isBot,
    onSiteClick,
    continued,
    pressed: continued && (searchParams.get("h") === "1" || genuineClick),
    externalReview: continued && searchParams.get("o") === "x",
    forwarded: outcome === "redirect",
    untracked: decision.untracked,
    // Where a /go link from outside came from: our own src tag (llms, ai_api,
    // extension), else the utm_source an assistant appended (ChatGPT adds
    // utm_source=chatgpt.com), else the referring site.
    origin: src || (searchParams.get("utm_source") ? `utm_${searchParams.get("utm_source")}` : "") || trafficSource.refererHost.replace(/:\d+$/, ""),
  }));

  // Server-side counterpart to the client `provider_clicked` event. Distinct
  // event name so the two sinks measure clean, separate things:
  //   - provider_clicked (client, GA4 + Vercel) = UI button engagement
  //   - provider_clicked_server (server, GA4 only) = the redirect actually ran
  // The gap between the two = adblock + JS-failure rate.
  void serverTrack(
    "provider_clicked_server",
    { provider, corridor, amount: amount ?? 0, source, traffic_source: trafficSource.source, is_bot: trafficSource.isBot, id_source: idSource, click_id: clickId, genuine_click: genuineClick, gated, token_status: tokenStatus, outcome: reportedOutcome, onsite_click: onSiteClick, continued },
    clientId,
    geo,
    request,
    gaSession,
  );
  void serverTrack(
    "affiliate_redirect",
    {
      provider,
      corridor,
      amount: amount ?? 0,
      referer_path: new URL(referer, "https://sendmoneycompare.com").pathname.slice(0, 200),
      referer_host: trafficSource.refererHost,
      source,
      traffic_source: trafficSource.source,
      is_bot: trafficSource.isBot,
      id_source: idSource,
      click_id: clickId,
      genuine_click: genuineClick,
      gated,
      token_status: tokenStatus,
      outcome: reportedOutcome,
      onsite_click: onSiteClick,
      continued,
    },
    clientId,
    geo,
    request,
    gaSession,
  );

  // The click log (src/lib/click-log.ts): every hit, with the click id the
  // partner receives as subId1, so its report can be matched click by click.
  const logHit = (to: ClickLogEntry["to"], host?: string) => after(() => logClick({
    t: hitAt, r: "go", p: provider, id: clickId, to, host,
    from: continued ? "continue" : onSiteClick ? "site" : "outside",
    c: geo.country, src, ad, rt: corridor || undefined, amt: amount,
    ref: trafficSource.refererHost || undefined, ua: userAgent,
  }));

  // --- Route by outcome --------------------------------------------------
  // "interstitial" / "not_forwarded": the review page (TapTap cross-sell, app,
  // WhatsApp; see redirect-decision.ts). The provider redirect fires only when
  // its Continue comes back with ?continue=1, so a hit nobody clicks through
  // never forwards. The query rides along so attribution survives the trip.
  if (outcome !== "redirect") {
    logHit(outcome === "not_forwarded" ? "crawler" : "review");
    const review = NextResponse.redirect(new URL(reviewPath(provider, request.url, "go"), request.url), {
      status: 302,
      headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
    });
    if (mintedVid && !trafficSource.isBot) review.cookies.set("smc_vid", vid, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return review;
  }

  const url = (decision.untracked && untrackedProviderUrl(provider)) || getAffiliateUrl(provider, {
    sourceCurrency: from,
    targetCurrency: to,
    sourceAmount: amount,
    clickref: src,
    clickId,
    corridor,
    source,
    page,
    site,
    ad,
  });

  const host = destinationHost(url);
  logHit(decision.untracked ? "plain" : host && !host.endsWith("sendmoneycompare.com") ? "partner" : "own", host);

  const redirect = NextResponse.redirect(url, {
    status: 302,
    headers: { "X-Robots-Tag": "noindex, nofollow" },
  });

  // Persist a freshly-minted visitor id so this external/direct clicker is
  // recognized on any future visit. Safe to Set-Cookie here: /go is a noindex
  // 302 redirect, never an indexed/cacheable HTML page, so the May-2026
  // cache-poisoning concern (Set-Cookie -> private,max-age=0 on crawled HTML)
  // does not apply. Only set when minted, to avoid rewriting an existing id.
  if (mintedVid && !trafficSource.isBot) {
    redirect.cookies.set("smc_vid", vid, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return redirect;
}
