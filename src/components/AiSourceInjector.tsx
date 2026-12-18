"use client";

import { analyticsAllowed, CONSENT_EVENT } from "@/lib/consent";
import { useEffect } from "react";

// Intercepts all /go/ link clicks and appends two query params so the
// server-side redirect route can attribute the affiliate click correctly:
//
//   - ai_src=<platform>  when the session originated from an AI assistant
//     (ChatGPT, Copilot, Perplexity, …). Stored in sessionStorage as
//     `first_ai_src` by the GTAG_INLINE bootstrap in layout.tsx.
//
//   - cid=<ga4_client_id>  the live GA4 client_id for this browser session.
//     Forwarding it is more reliable than the server parsing the _ga cookie
//     (which a UK/EU user may not have accepted yet); without it the /go/ route
//     fabricates a throwaway client_id per click — every server event lands
//     in GA4's "Unassigned" channel with no traffic source, scattering
//     affiliate conversions away from the channel that actually drove them
//     (notably AI assistants). Forwarding the real client_id lets GA4 stitch
//     provider_clicked_server back onto the originating session.
export default function AiSourceInjector() {
  useEffect(() => {
    // Resolve the GA4 client_id once on mount and cache it. gtag('get') is
    // async (callback-based); we kick it off early so it's ready by click time.
    let clientId: string | null = null;
    // The GA4 session id too: with only the client id, GA4 attaches the
    // server's click events to no session and reports their source as
    // "Unassigned" (ga4-server.ts, sessionFromParam). Read again at click time,
    // because a session started after mount (30 minutes idle) has a new id.
    let sessionId: string | null = null;
    function resolveClientId() {
    clientId = null;
    sessionId = null;
    refreshIds();
    }
    // Overwrites only when gtag answers, so a tap faster than the callback
    // still carries the ids read at mount.
    function refreshIds() {
    if (!analyticsAllowed()) return;
    try {
      const g = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
      if (typeof g === "function") {
        g("get", "G-HJH07QEJ30", "client_id", (id: string) => {
          if (id && analyticsAllowed()) clientId = id;
        });
        g("get", "G-HJH07QEJ30", "session_id", (id: string | number) => {
          if (id && analyticsAllowed()) sessionId = String(id);
        });
      }
    } catch { /* gtag unavailable */ }
    }
    resolveClientId();
    window.addEventListener(CONSENT_EVENT, resolveClientId);

    // Cache of pre-fetched click-tokens, keyed by provider slug. A token is
    // minted on pointerdown/hover (before the click resolves) so it's ready to
    // stamp synchronously in handleClick — we can't await inside a click handler
    // without breaking the anchor's native open-in-new-tab / middle-click.
    const tokenCache = new Map<string, string>();
    const tokenInFlight = new Set<string>();
    // The last link stamped before any click (pointerdown, or its menu): a
    // menu's "Open in new tab" comes seconds later, after the token arrives.
    let stampedEarly: { provider: string; anchor: HTMLAnchorElement } | null = null;

    // e.target is not always an Element. `pointerenter` is dispatched to every
    // node in the ancestor chain, document included, so the capture-phase
    // listener below receives events whose target is `document` itself; a click
    // can also land on a text node. Neither has .closest(), and calling it threw
    // "t.target.closest is not a function" out of the handler. instanceof Element
    // covers document, text nodes and window in one check.
    function closestAnchor(e: Event): HTMLAnchorElement | null {
      const t = e.target;
      return t instanceof Element ? t.closest("a") : null;
    }

    function providerFromHref(href: string): string | null {
      const m = href.match(/\/(?:go|out)\/([a-z0-9][a-z0-9-]*)/i);
      return m ? m[1].toLowerCase() : null;
    }

    // Pre-mint a token for this provider so the click handler has one ready.
    // The token is bound to the provider + a short TTL server-side, so pre-
    // fetching on hover doesn't weaken it: a scraper that never hovers/clicks
    // never obtains one.
    function prefetchToken(provider: string) {
      if (tokenCache.has(provider) || tokenInFlight.has(provider)) return;
      tokenInFlight.add(provider);
      fetch(`/api/click-token?provider=${encodeURIComponent(provider)}`, {
        // same-origin; keepalive lets it survive the imminent navigation
        keepalive: true,
      })
        .then((r) => (r.ok ? r.json() : { token: "" }))
        .then((d: { token?: string }) => {
          if (!d.token) return;
          tokenCache.set(provider, d.token);
          // Hand it to a link stamped before the token existed.
          if (stampedEarly?.provider === provider) {
            const { anchor } = stampedEarly;
            const href = anchor.getAttribute("href");
            if (href) {
              const u = new URL(href, window.location.origin);
              if (u.searchParams.has("click_id") && !u.searchParams.has("t")) {
                u.searchParams.set("t", d.token);
                anchor.setAttribute("href", `${u.pathname}${u.search}${u.hash}`);
              }
            }
          }
        })
        .catch(() => { /* fail-open: click proceeds untokenized */ })
        .finally(() => tokenInFlight.delete(provider));
    }

    // A link's menu ("Open in new tab", "Copy link": a right-click, a long
    // press, the keyboard's menu key) fires no click, so a person who opened a
    // Send button that way reached /go with no click stamp and was counted as
    // a link from outside (2026-12-18). The stamp is written on pointerdown,
    // which comes before every menu on every device (iOS fires no contextmenu
    // on a long press; Google's results rewrite their links on mousedown for
    // the same reason), and again on contextmenu for the menu key. The click
    // that usually follows stamps once more, with a fresh click_id. A link
    // copied this way and opened later still carries the stamp: it counts as a
    // click from our pages, which is where it began.
    function handlePointerDown(e: Event) {
      const target = closestAnchor(e);
      if (!target) return;
      const href = target.getAttribute("href");
      if (!href || (!href.includes("/go/") && !href.includes("/out/"))) return;
      const provider = providerFromHref(href);
      if (e.type === "pointerdown") {
        refreshIds();
        if (stamp(target) && provider) stampedEarly = { provider, anchor: target };
      }
      if (provider) prefetchToken(provider);
    }

    function handleMenu(e: MouseEvent) {
      const target = closestAnchor(e);
      if (!target) return;
      const href = target.getAttribute("href");
      const provider = href ? providerFromHref(href) : null;
      if (stamp(target) && provider) {
        stampedEarly = { provider, anchor: target };
        prefetchToken(provider);
      }
    }

    function handleClick(e: MouseEvent) {
      if (e.type === "auxclick" && e.button !== 1) return;
      const target = closestAnchor(e);
      if (target) stamp(target);
    }

    /** Stamp a /go or /out link; true when it got a fresh click_id. */
    function stamp(target: HTMLAnchorElement): boolean {
      const href = target.getAttribute("href");
      if (!href || !href.includes("/go/") && !href.includes("/out/")) return false;
      const url = new URL(href, window.location.origin);
      if (url.origin !== window.location.origin) return false;
      // A review-page confirmation completes the original provider choice.
      // Keep its signed token and click ID so the redirect and beacon reconcile.
      if (url.searchParams.get("continue") === "1" && url.searchParams.has("click_id")) {
        if (!analyticsAllowed()) {
          url.searchParams.delete("cid");
          url.searchParams.delete("sid");
          url.searchParams.delete("ai_src");
          target.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
        }
        return false;
      }

      let aiSrc: string | null = null;
      try { if (analyticsAllowed()) aiSrc = sessionStorage.getItem("first_ai_src"); } catch { /* unavailable */ }

      // Always add a unique click_id so the server affiliate_redirect event is
      // individually identifiable — this is the per-click proof partners (e.g.
      // TapTap, $1/click) can reconcile against, and it ties the client click
      // to the server redirect. cid/ai_src are added only when available.
      const clickId = `smc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      const extra = new URLSearchParams();
      extra.set("click_id", clickId);
      if (aiSrc) extra.set("ai_src", aiSrc);
      if (clientId && analyticsAllowed()) extra.set("cid", clientId);
      if (sessionId && analyticsAllowed()) extra.set("sid", sessionId);

      // Signed click-token proving this is a genuine on-site click. Pre-fetched
      // on pointerdown; if it didn't arrive in time we stamp nothing and the
      // click is treated as tokenless (routed through the interstitial) rather
      // than blocked — fail-open, never lose a real click.
      const provider = providerFromHref(href);
      const token = provider ? tokenCache.get(provider) : undefined;
      if (token) extra.set("t", token);

      // Mutate the href in place rather than forcing window.location — this
      // preserves the anchor's native behavior (target="_blank", modifier-key
      // open-in-new-tab, middle-click) instead of hijacking every navigation.
      // Refresh per activation, including removal after consent withdrawal.
      for (const key of ["click_id", "cid", "sid", "ai_src", "t"]) url.searchParams.delete(key);
      extra.forEach((value, key) => url.searchParams.set(key, value));
      target.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
      return true;
    }

    // pointerdown fires before click on every device (mouse, touch, pen), giving
    // the token fetch a head start. pointerenter (hover) pre-warms on desktop.
    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("pointerenter", handlePointerDown, true);
    document.addEventListener("click", handleClick);
    document.addEventListener("auxclick", handleClick);
    document.addEventListener("contextmenu", handleMenu, true);
    return () => {
      window.removeEventListener(CONSENT_EVENT, resolveClientId);
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("pointerenter", handlePointerDown, true);
      document.removeEventListener("click", handleClick);
      document.removeEventListener("auxclick", handleClick);
      document.removeEventListener("contextmenu", handleMenu, true);
    };
  }, []);

  return null;
}
