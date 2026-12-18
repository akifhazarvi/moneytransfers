"use client";
import { useEffect, useRef } from "react";
import { trackCrossSellViewed, trackCrossSellNavigation } from "@/lib/analytics";
import { useAnalyticsConsent } from "@/lib/use-analytics-consent";

/**
 * One view per placement per page view (50% visible), with consent. TapTap's
 * spotlight by default; a sponsor's card (SponsorCard) passes its provider and
 * `placement="sponsor"`, so the two never share a count.
 */
export default function ConversionImpression({ source, corridor, provider = "taptap-send", placement = "spotlight" }: {
  source: string;
  corridor: string;
  provider?: string;
  placement?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const allowed = useAnalyticsConsent();
  useEffect(() => {
    const element = ref.current?.parentElement;
    if (!element || !allowed) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest("a") : null;
      if (target?.getAttribute("href") === `/companies/${provider}`) {
        trackCrossSellNavigation("review", source, placement, provider, corridor);
      }
    };
    element.addEventListener("click", onClick);
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        trackCrossSellViewed(source, placement, provider, corridor);
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    // The action area remains measurable even on a short mobile viewport.
    observer.observe(element.querySelector(".conversion-spotlight-actions") || element);
    return () => { observer.disconnect(); element.removeEventListener("click", onClick); };
  }, [source, corridor, provider, placement, allowed]);
  return <span ref={ref} hidden />;
}
