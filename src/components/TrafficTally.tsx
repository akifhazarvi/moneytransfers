"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Counts each page a person engages with into a daily per-country total
 * (/api/tally → src/lib/traffic-tally.ts, and the people ledger,
 * src/lib/people-ledger.ts). It sends whether this is the visit's landing page
 * and, for a landing, where it came from: the link's utm_source, else the
 * referring site's hostname (never its path). No cookie, id or page leaves the
 * browser, so it needs no analytics consent.
 *
 * An engaged page counts on the reader's first pointer, touch, key or scroll
 * (on /go and /out: pointer, touch, key or wheel, never scroll), not on
 * render. A load is sent too, as soon as the page's script runs (once the
 * page is shown, if it was prerendered), to the people ledger only, so people
 * who leave without touching the page are counted as well (owner,
 * 2026-12-18: "track all kind of users"). A browser that declares automation
 * (navigator.webdriver: our own e2e runs) sends neither.
 */
export default function TrafficTally() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (navigator.webdriver) return;
    let landing = false;
    let ref = "";
    if (first.current) {
      first.current = false;
      try { landing = !document.referrer || new URL(document.referrer).host !== location.host; } catch { landing = true; }
      if (landing) {
        const utm = new URLSearchParams(location.search).get("utm_source");
        try { ref = utm ? `utm_${utm}` : document.referrer ? new URL(document.referrer).hostname : ""; } catch { ref = ""; }
        ref = ref.slice(0, 64);
      }
    }
    const beacon = (body: Record<string, unknown>) => void fetch("/api/tally", { method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" }, body: JSON.stringify(ref ? { ...body, ref } : body), keepalive: true }).catch(() => {});
    const doc = document as Document & { prerendering?: boolean };
    const loaded = () => beacon({ step: "loaded", landing });
    if (doc.prerendering) doc.addEventListener("prerenderingchange", loaded, { once: true });
    else loaded();
    const review = /\/(?:go|out)\//.test(pathname);
    const events = review ? ["pointerdown", "pointermove", "keydown", "touchstart", "wheel"] : ["pointerdown", "keydown", "scroll", "touchstart"];
    const opts = { passive: true, capture: true } as const;
    const remove = () => {
      events.forEach(e => window.removeEventListener(e, send, opts));
      doc.removeEventListener("prerenderingchange", loaded);
    };
    function send() {
      remove();
      beacon({ landing });
    }
    events.forEach(e => window.addEventListener(e, send, opts));
    return remove;
  }, [pathname]);

  return null;
}
