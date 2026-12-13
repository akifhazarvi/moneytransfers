"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "@/components/EligibleLink";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import ProviderLink from "@/components/ProviderLink";
import { getGoUrl } from "@/lib/affiliate";
import { trackCrossSellViewed, trackCrossSellNavigation, trackGuideSidebarCTA } from "@/lib/analytics";
import { crossSellComparisonHref, type CrossSellPartner, type TransferContext, type TransferIntent } from "@/lib/provider-cross-sell";
import { useAnalyticsConsent } from "@/lib/use-analytics-consent";

export interface ProviderCrossSellCardsProps {
  partners: CrossSellPartner[];
  source: string;
  placement: "inline" | "sidebar" | "library" | "page-end";
  intent?: TransferIntent;
  context?: TransferContext;
  title?: string;
}

export default function ProviderCrossSellCards({ partners, source, placement, intent = "personal", context, title }: ProviderCrossSellCardsProps) {
  const ref = useRef<HTMLElement>(null);
  const allowed = useAnalyticsConsent();
  const attribution = `partner_${placement}:${source}`;
  const corridor = context ? `${context.from}-${context.to}` : "";
  const compact = placement === "inline" || placement === "sidebar";
  const providerIds = partners.map((partner) => partner.slug).join(",");

  useEffect(() => {
    const element = ref.current;
    if (!element || !providerIds || !allowed || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const provider = entry.target.closest("[data-partner]")?.getAttribute("data-partner");
        if (provider) trackCrossSellViewed(attribution, placement, provider, corridor);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.5 });
    element.querySelectorAll(".partner-actions").forEach(action => observer.observe(action));
    return () => observer.disconnect();
  }, [attribution, placement, providerIds, corridor, allowed]);

  const compareHref = crossSellComparisonHref(intent, context);
  if (!partners.length) return (
    <aside className={`provider-cross-sell provider-cross-sell--${placement}`} aria-label="Compare transfer options">
      <p className="partner-name">Find a provider for your transfer.</p>
      <p className="partner-description">Choose your destination and compare {intent === "business" ? "business payment services" : "the available options"}.</p>
      <div className="partner-section-footer"><Link href={compareHref} onClick={() => {
        trackCrossSellNavigation("compare", attribution, placement, "", corridor);
        if (placement === "sidebar" && source.startsWith("guide:")) trackGuideSidebarCTA(source.slice(6));
      }}>Compare providers <ArrowRight size={15} aria-hidden="true" /></Link></div>
    </aside>
  );
  return (
    <aside ref={ref} className={`provider-cross-sell provider-cross-sell--${placement}`} aria-label="Transfer partner options" data-provider-cross-sell={placement}>
      <div className="partner-section-heading" data-partner-heading>
        {compact && <p className="partner-eyebrow">Sponsored</p>}
        {/* Not a heading: a widget's title is the same on every page it sits
            on, and an H2 shared by 246 pages reads to a crawler as the page
            template, not the page (2026-09-27, check:headings). The page-end
            module shows no title at all — the same visible line closed 200+
            pages (2026-09-25); the aside's aria-label names it. */}
        {!compact && placement !== "page-end" && <p className="partner-section-title">{title || "Ready for your next transfer?"}</p>}
        {context && <p className="partner-corridor">For {context.amount.toLocaleString("en-US")} {context.from} → {context.to}</p>}
      </div>
      <div className={`partner-grid${partners.length === 2 ? " partner-grid--two" : ""}`}>
        {partners.map((partner, index) => (
          <div className={`partner-card${index === 0 ? " partner-card--featured" : ""}`} key={partner.slug} data-partner={partner.slug}>
            <div className="partner-identity">
              <span className="partner-logo"><Image src={partner.logo} alt="" width={44} height={44} unoptimized /></span>
              <div><p className="partner-name">{partner.name}</p>{placement !== "page-end" && <p className="partner-label">{partner.label}</p>}</div>
            </div>
            {/* No per-partner description: the label above already says what
                the service is for, and the same three sentences under the same
                three cards on every page were the single most repeated block in
                the round-2 duplication audit (2026-09-24). */}
            <div className="partner-actions">
              <ProviderLink
                href={getGoUrl(partner.slug, { sourceCurrency: context?.from, targetCurrency: context?.to, sourceAmount: context?.amount, clickref: attribution })}
                provider={partner.slug} source={attribution} corridor={corridor} className="partner-primary"
              >{partner.slug === "taptap-send" ? "See your TapTap Send rate" : `Check ${partner.name} rates`} <ArrowUpRight size={16} aria-hidden="true" /></ProviderLink>
              {/* Not on the page-end module: that one closes 118+ pages, and
                  three identical review links were most of its words. */}
              {placement !== "page-end" && (
              <Link className="partner-review" unlinked="hide" href={`/companies/${partner.slug}`} onClick={() => trackCrossSellNavigation("review", attribution, placement, partner.slug, corridor)}>
                Read {partner.name} review <ArrowRight size={14} aria-hidden="true" />
              </Link>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="partner-section-footer">
        <p>Paid placement — we may earn a commission.</p>
        <Link href={compareHref} onClick={() => {
          trackCrossSellNavigation("compare", attribution, placement, "", corridor);
          if (placement === "sidebar" && source.startsWith("guide:")) trackGuideSidebarCTA(source.slice(6));
        }}>Compare {intent === "business" ? "business providers" : "all providers"}<ArrowRight size={15} aria-hidden="true" /></Link>
      </div>
    </aside>
  );
}
