"use client";

import { useSyncExternalStore } from "react";
import { feeFreeMark } from "@/lib/fee-free-mark";
import Image from "next/image";
import { Star } from "lucide-react";
import Link from "@/components/EligibleLink";
import Container from "@/components/Container";
import ProviderLink from "@/components/ProviderLink";
import ConversionImpression from "@/components/ConversionImpression";
import SponsorImpression from "@/components/SponsorImpression";
import { getGoUrl } from "@/lib/affiliate";
import { cookieCountry } from "@/lib/consent";
import { providerLogo } from "@/lib/provider-logo";
import { COUNTRY_SEND_CURRENCY, routeTier, type Sponsorship, sponsorOffer } from "@/data/sponsorships";
import { COUNTRY_TO_CURRENCY } from "@/data/geo-corridors";
import appRatings from "@/data/scraped/app-store-ratings.json";
import trustpilotRatings from "@/data/scraped/trustpilot-ratings.json";

/**
 * A sponsor's card (src/data/sponsorships.ts): labelled "Sponsored", beside
 * the comparison, never a row in it.
 *
 * Rendered in the browser only, after mount: the server HTML holds nothing.
 * Its sentences would otherwise repeat on ~60 prerendered pages, and measured
 * with scripts/check-duplication.ts on 2026-12-18 the server-rendered card
 * raised 54 pages' duplicate share by more than 0.5 points (US route pages up
 * to +1.9, Western Union's compare pages up to +8): rule 3's limit. The live
 * activity toast is rendered in the browser for the same reason.
 *
 * What it may say is what TapTap's spotlight may say:
 * - The quote is the sponsor's own row from the comparison the page renders
 *   (`quote`), so the card can never show a better number than the table.
 *   No quote, no figures: the card names the sponsor and links to it.
 * - Ratings are measured (Trustpilot and app-store scrapes), never typed.
 * - No "best", "cheapest" or rank (rule 5), no heading (rule 4: a widget
 *   titles itself with a <p>; its landmark is the <aside aria-label>).
 *
 * Clicks carry `src=sponsor_<slug>:<surface>:<priority|other>`, which reaches
 * the partner as Impact subId3, with the route in subId2.
 *
 * Variants: "card" in a list, "section" as a page block, "strip" (one line and
 * a button) under the corridor hero's top-ranked card.
 *
 * One sponsor per page: where this card runs, TapTap's Sponsored card does not
 * (src/data/sponsorships.ts, src/lib/sponsor-placement.ts).
 */

export interface SponsorQuote {
  fromCurrency: string;
  toCurrency: string;
  sendAmount: number;
  receiveAmount: number;
  exchangeRate: number;
  fee: number;
  feeUnknown?: boolean;
}

const subscribeNever = () => () => {};

/** Measured ratings for a sponsor's card: Trustpilot and app-store scrapes, never typed. */
export function ratingsLine(slug: string): string {
  const k = (n: number) => `${Math.round(n / 1000).toLocaleString("en-US")}K`;
  const tp = (trustpilotRatings as { slug: string; score: number | null; totalReviews: number | null }[]).find((x) => x.slug === slug);
  const r = (appRatings as { slug: string; apple?: { score: number } | null; googlePlay?: { score: number } | null }[]).find((x) => x.slug === slug);
  return [
    tp?.score != null && `${tp.score.toFixed(1)} Trustpilot${tp.totalReviews ? ` (${k(tp.totalReviews)} reviews)` : ""}`,
    r?.apple && `${r.apple.score.toFixed(1)} App Store`,
    r?.googlePlay && `${r.googlePlay.score.toFixed(1)} Google Play`,
  ].filter(Boolean).join(" · ");
}

export default function SponsorCard({ sponsorship, surface, route, quote, variant = "card", showReviewLink = true }: {
  sponsorship: Sponsorship;
  /** Where the card sits: corridor, send-money, company-review, compare, alternatives, go-review. */
  surface: string;
  /** The route the page prices; absent on the sponsor's own pages. */
  route?: { from: string; to: string; amount: number };
  /** The sponsor's row from the comparison this page renders, when it has one. */
  quote?: SponsorQuote;
  variant?: "section" | "card" | "strip";
  /** False on the sponsor's own review page. */
  showReviewLink?: boolean;
}) {
  // false during SSR and hydration, true once mounted: no setState in an effect.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  if (!mounted) return null;

  const { provider, name } = sponsorship;
  const tier = route ? routeTier(sponsorship, route.from, route.to) : "own";
  const source = `sponsor_${provider}:${surface}:${tier}`;
  const corridor = route ? `${route.from}-${route.to}` : "";
  // The sponsor's own offer where it covers this transfer (sponsorships.ts
  // `offer`): printed as its claim, with its conditions and terms, and the
  // card is then counted under the offer's creative at the network.
  const country = route ? null : cookieCountry(document.cookie);
  const offer = sponsorOffer(sponsorship, route?.from, country, quote && !quote.feeUnknown ? quote.fee : undefined);
  const ad = offer?.ad;
  // With no route, the visitor's own sending currency picks the sponsor's
  // site for their country, as in SponsorBar (Western Union: US, Canada, UK,
  // Australia; anywhere else its root, which forwards to the reader's own).
  const from = country ? COUNTRY_SEND_CURRENCY[country] ?? COUNTRY_TO_CURRENCY[country] : undefined;
  const href = getGoUrl(provider, route ? { sourceCurrency: route.from, targetCurrency: route.to, sourceAmount: route.amount, clickref: source, ad } : { ...(from ? { sourceCurrency: from } : {}), clickref: source, ad });
  const offerLine = offer && <p className="sponsor-offer"><strong>{`${offer.text}*`}</strong></p>;
  const offerTerms = offer && (
    <p className="sponsor-offer-terms">
      {`*${offer.conditions}`}{" "}
      <ProviderLink href={getGoUrl(provider, { clickref: `${source}:terms`, ad: offer.ad, page: offer.page })} provider={provider} source={`${source}:terms`} corridor={corridor} className="sponsor-offer-link">Offer terms</ProviderLink>
    </p>
  );
  const money = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  const proof = ratingsLine(provider);
  const priced = quote && !quote.feeUnknown && quote.receiveAmount > 0;
  const feeFree = priced ? feeFreeMark({ providerSlug: provider, fee: quote.fee }) : {};
  const receiveText = priced ? `${quote.receiveAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${quote.toCurrency}` : "";
  const feeText = priced ? (quote.fee === 0 ? "no transfer fee" : `${money(quote.fee)} ${quote.fromCurrency} fee`) : "";
  const terms = priced ? `for ${money(quote.sendAmount)} ${quote.fromCurrency} · ${feeText} · rate ${quote.exchangeRate.toFixed(4)}` : "";
  const cta = route ? `Send ${money(route.amount)} ${route.from} with ${name}` : `Visit ${name}`;
  // The sponsor's own colours (src/data/sponsorships.ts `brand`).
  const brandVars = { ["--sp-bg" as string]: sponsorship.brand.bg, ["--sp-fg" as string]: sponsorship.brand.fg, ["--sp-btn" as string]: sponsorship.brand.button, ["--sp-btn-fg" as string]: sponsorship.brand.buttonText };
  const logo = <span className="sponsor-logo-tile"><Image src={providerLogo(provider)} alt="" width={30} height={30} /></span>;

  if (variant === "strip") {
    return (
      <aside className="sponsor-strip sponsor-branded" style={brandVars} aria-label={`Sponsored: ${name}`} data-sponsor={provider} data-nosnippet {...feeFree}>
        <ConversionImpression source={source} corridor={corridor} provider={provider} placement="sponsor" />
        <SponsorImpression sponsorship={sponsorship} ad={ad} />
        <div className="sponsor-strip-head">
          {logo}
          <p className="sponsor-strip-name">{name}</p>
          <span className="sponsor-chip">Sponsored</span>
        </div>
        {priced ? (
          <div className="sponsor-strip-pay">
            <span>Recipient gets</span>
            <strong>{receiveText}</strong>
            <small>{`for ${money(quote.sendAmount)} ${quote.fromCurrency} · ${feeText}`}</small>
          </div>
        ) : proof && <p className="sponsor-strip-meta">{proof}</p>}
        {offerLine}
        <ProviderLink href={href} provider={provider} source={source} corridor={corridor} className="conversion-button sponsor-button sponsor-strip-button">{`Send with ${name}`}</ProviderLink>
        <p className="sponsor-strip-note">{`Paid placement by ${name}. The ranking below stays ordered by what your recipient gets.`}</p>
        {offerTerms}
      </aside>
    );
  }

  const card = (
    <aside className={offer ? "conversion-spotlight sponsor-card sponsor-branded has-offer" : "conversion-spotlight sponsor-card sponsor-branded"} style={brandVars} aria-label={`Sponsored: ${name}`} data-sponsor={provider} data-nosnippet {...feeFree}>
      <ConversionImpression source={source} corridor={corridor} provider={provider} placement="sponsor" />
        <SponsorImpression sponsorship={sponsorship} ad={ad} />
      <div className="conversion-spotlight-heading">
        {logo}
        <div>
          <div className="conversion-spotlight-namerow">
            <p className="conversion-spotlight-title">{name}</p>
            <span className="sponsor-chip">Sponsored</span>
          </div>
          {proof && <p className="conversion-spotlight-proof"><Star size={12} aria-hidden="true" /><span>{proof}</span></p>}
        </div>
      </div>
      {priced && (
        <div className="conversion-spotlight-payout">
          <span>Recipient gets</span>
          <strong>{receiveText}</strong>
          <small>{terms}</small>
        </div>
      )}
      {offerLine}
      <div className="conversion-spotlight-actions">
        <ProviderLink href={href} provider={provider} source={source} corridor={corridor} className="conversion-button sponsor-button">{cta}</ProviderLink>
        {showReviewLink && <Link href={`/companies/${provider}`} unlinked="hide" className="conversion-text-link">{`Read our ${name} review`}</Link>}
      </div>
      <p className="conversion-disclosure">{`Paid placement: ${name} pays us to show this card. Check the final rate, fees and delivery time with ${name} before you send. Our comparison stays ordered by what your recipient gets, whoever pays us.`}</p>
      {offerTerms}
    </aside>
  );
  return variant === "section" ? <section className="py-8"><Container>{card}</Container></section> : card;
}
