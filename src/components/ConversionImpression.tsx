"use client";
import { useEffect, useRef } from "react";
import { trackCrossSellViewed, trackCrossSellNavigation } from "@/lib/analytics";
import { useAnalyticsConsent } from "@/lib/use-analytics-consent";

export default function ConversionImpression({ source, corridor }: { source: string; corridor: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const allowed = useAnalyticsConsent();
  useEffect(() => {
    const element = ref.current?.parentElement;
    if (!element || !allowed) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a") : null;
      if (target?.getAttribute("href") === "/companies/taptap-send") {
        trackCrossSellNavigation("review", source, "spotlight", "taptap-send", corridor);
      }
    };
    element.addEventListener("click", onClick);
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        trackCrossSellViewed(source, "spotlight", "taptap-send", corridor);
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    // The action area remains measurable even on a short mobile viewport.
    observer.observe(element.querySelector(".conversion-spotlight-actions") || element);
    return () => { observer.disconnect(); element.removeEventListener("click", onClick); };
  }, [source, corridor, allowed]);
  return <span ref={ref} hidden />;
}
