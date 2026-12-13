import { getCorridor } from "@/data/corridors";
import { compareHashHref, isLinkEligible } from "@/lib/link-eligibility";

/**
 * Points an HTML body's corridor links that may not be linked from this page
 * (a /send-money/<slug> page Google is told not to index) at the comparison
 * for the same pair — the eligible stand-in CLAUDE.md rule 14 names
 * (`compareHashHref`). Without it, gateBodyLinks unwrapped them to plain text:
 * 134 corridor links in 59 guides on 2026-12-12, 45 of them "Compare live AED
 * to INR rates →" calls to action that read as links and went nowhere.
 *
 * Server-only (it reads the corridor table). renderDataTokens and sanitizeHtml
 * run it just before gateBodyLinks; an eligible corridor link, an unknown slug
 * and every other href are left exactly as written.
 */
export function routeIneligibleCorridorLinks(html: string): string {
  if (!html.includes("/send-money/")) return html;
  return html.replace(/href=(["'])\/send-money\/([a-z0-9-]+)\/?\1/g, (whole, q: string, slug: string) => {
    if (isLinkEligible(`/send-money/${slug}`)) return whole;
    const corridor = getCorridor(slug);
    if (!corridor?.fromCurrency || !corridor.toCurrency) return whole;
    return `href=${q}${compareHashHref(corridor.fromCurrency, corridor.toCurrency)}${q}`;
  });
}
