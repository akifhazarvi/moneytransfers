"use client";

import { useEffect, useRef } from "react";
import { consentRequired, cookieCountry, effectiveConsent, privacySignal } from "@/lib/consent";
import type { Sponsorship } from "@/data/sponsorships";

/**
 * The sponsor's own count of a view: its network's impression pixel (Western
 * Union: Impact's imp.pxf.io), once per placement per page view, when half of
 * the placement is on screen. Beside ConversionImpression, which counts the
 * same view for our GA4.
 *
 * Only where no consent banner is asked (the US and Canada among them) and
 * analytics is not switched off (Cookie settings, Global Privacy Control): the
 * EU/UK/CH banner tells readers nothing is used for ads, so even an Allow
 * there sends nothing. Automated browsers (our e2e and checks) never send.
 */
export default function SponsorImpression({ sponsorship, ad }: { sponsorship: Sponsorship; ad?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const creative = ad ?? sponsorship.linkAd;
  const pixel = sponsorship.impressionPixel;
  useEffect(() => {
    const element = ref.current?.parentElement;
    if (!element || !pixel || !creative || navigator.webdriver) return;
    const country = cookieCountry(document.cookie);
    if (consentRequired(country) || !effectiveConsent(document.cookie, privacySignal(), country).analytics) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        const img = new Image(1, 1);
        img.src = pixel.replace("{ad}", encodeURIComponent(creative));
        observer.disconnect();
      }
    }, { threshold: 0.5 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [pixel, creative]);
  return <span ref={ref} hidden />;
}
