"use client";

import { useSyncExternalStore } from "react";
import Image from "next/image";
import { Star } from "lucide-react";
import Link from "@/components/EligibleLink";
import ProviderLink from "@/components/ProviderLink";
import CircleFlag from "@/components/CircleFlag";
import ConversionImpression from "@/components/ConversionImpression";
import SponsorImpression from "@/components/SponsorImpression";
import { ratingsLine } from "@/components/SponsorCard";
import { getGoUrl } from "@/lib/affiliate";
import { compareHashHref } from "@/lib/link-eligibility";
import { feeFreeMark } from "@/lib/fee-free-mark";
import { providerLogo } from "@/lib/provider-logo";
import { type Sponsorship, sponsorOffer } from "@/data/sponsorships";
import type { SponsorFeatureRoute } from "@/lib/sponsor-feature";

const subscribeNever = () => () => {};

/**
 * The featured unit (src/data/sponsorships.ts `featured`): the sponsor in its
 * own colours with its priority routes, each priced from its own row in the
 * comparison (src/lib/sponsor-feature.ts) and with its own Send button, plus
 * one call to action for the sponsor itself. Home hero, the top of /companies,
 * and high on the sponsor's own review page, for every visitor in every
 * country (owner, 2026-12-18). Labelled "Sponsored", outside every ranking.
 *
 * The head (logo, name, "Sponsored", the main button) is in the server HTML,
 * so the band is there at first paint; the routes, ratings, offer and
 * disclosure render after mount into space the CSS holds
 * (.sponsor-feature-body), like SponsorCard and for the same reason: the same
 * sentences server-rendered on three pages would raise each page's duplicate
 * share (rule 3).
 *
 * What it may say is what SponsorCard may say: the sponsor's own quotes, only
 * where it pays within MAX_SPONSOR_GAP_PCT of the route's top payout (a route
 * below that bar links to the comparison instead); measured ratings; the
 * sponsor's offer as its claim, with its conditions; no "best", "cheapest" or
 * rank (rule 5); no heading (rule 4). Clicks carry
 * `src=sponsor_<slug>:<surface>-feature:<priority|own>` (Impact subId3), the
 * route in subId2.
 */
export default function SponsorFeature({ sponsorship, surface, routes, showReviewLink = true }: {
  sponsorship: Sponsorship;
  /** Where it sits: home, companies, company-review. */
  surface: string;
  routes: readonly SponsorFeatureRoute[];
  /** False on the sponsor's own review page. */
  showReviewLink?: boolean;
}) {
  // false during SSR and hydration, true once mounted: no setState in an effect.
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const { provider, name } = sponsorship;
  const place = `${surface}-feature`;
  const brandVars = { ["--sp-bg" as string]: sponsorship.brand.bg, ["--sp-fg" as string]: sponsorship.brand.fg, ["--sp-btn" as string]: sponsorship.brand.button, ["--sp-btn-fg" as string]: sponsorship.brand.buttonText };
  const priced = routes.filter((r) => r.quote);
  // The offer covers the routes' sending currency; left out when every quote
  // shown already carries no fee (sponsorOffer), since it would add nothing.
  const from = routes[0]?.from;
  const maxFee = priced.length ? Math.max(...priced.map((r) => r.quote!.fee)) : undefined;
  const offer = sponsorOffer(sponsorship, from, null, maxFee);
  const ad = offer?.ad;
  const ownSource = `sponsor_${provider}:${place}:own`;
  const amount = routes[0]?.amount ?? 1000;
  const proof = mounted ? ratingsLine(provider) : "";
  const money = (n: number, digits = 2) => n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

  return (
    <aside className="sponsor-feature sponsor-branded" style={brandVars} aria-label={`Sponsored: ${name}`} data-sponsor={provider} data-nosnippet>
      <div className="sponsor-feature-head">
        <span className="sponsor-logo-tile"><Image src={providerLogo(provider)} alt="" width={30} height={30} /></span>
        <p className="sponsor-feature-name">{name}</p>
        <span className="sponsor-chip">Sponsored</span>
        <ProviderLink href={getGoUrl(provider, { clickref: ownSource, ad })} provider={provider} source={ownSource} className="conversion-button sponsor-button sponsor-feature-cta">{`Send with ${name}`}</ProviderLink>
      </div>
      <div className="sponsor-feature-body">
        {mounted && (
          <>
            <ConversionImpression source={ownSource} corridor="" provider={provider} placement="sponsor" />
            <SponsorImpression sponsorship={sponsorship} ad={ad} />
            <p className="sponsor-feature-lede">{`Sending ${money(amount, 0)} ${from} from the US? What ${name} delivers, from its quotes in our comparison:`}</p>
            {proof && <p className="sponsor-feature-proof"><Star size={12} aria-hidden="true" /><span>{proof}</span></p>}
            <ul className="sponsor-feature-routes">
              {routes.map((r) => {
                const source = `sponsor_${provider}:${place}:priority`;
                const corridor = `${r.from}-${r.to}`;
                const compare = <Link href={compareHashHref(r.from, r.to, r.amount)} className="sponsor-feature-compare">{`Compare ${r.compared} providers`}</Link>;
                return (
                  <li key={corridor} className="sponsor-feature-route">
                    <p className="sponsor-feature-dest"><CircleFlag code={r.to} size={20} />{`To ${r.country}`}</p>
                    {r.quote ? (
                      <>
                        <strong>{`${r.symbol}${money(r.quote.receiveAmount, 0)}`}</strong>
                        <small {...feeFreeMark({ providerSlug: provider, fee: r.quote.fee })}>{r.quote.fee === 0 ? "No transfer fee" : `${money(r.quote.fee)} ${r.from} fee`}</small>
                        {r.cash != null && <small>{`Cash pickup ${r.symbol}${money(r.cash, 0)}`}</small>}
                        <ProviderLink
                          href={getGoUrl(provider, { sourceCurrency: r.from, targetCurrency: r.to, sourceAmount: r.amount, clickref: source, ad })}
                          provider={provider}
                          source={source}
                          corridor={corridor}
                          className="sponsor-feature-send"
                        >{`Send to ${r.country}`}</ProviderLink>
                        {compare}
                      </>
                    ) : (
                      <>
                        <small>{"See every provider’s quote for this route."}</small>
                        {compare}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            {offer && <p className="sponsor-offer"><strong>{`${offer.text}*`}</strong></p>}
            <p className="sponsor-feature-note">
              {`Paid placement: ${name} pays us to feature it here. Recipient amounts are for ${money(amount, 0)} ${from}, fees included; check the final rate, fees and delivery time with ${name} before you send. Our comparison stays ordered by what your recipient gets, whoever pays us.`}
              {showReviewLink && <>{" "}<Link href={`/companies/${provider}`} unlinked="hide" className="sponsor-feature-compare">{`Read our ${name} review`}</Link></>}
            </p>
            {offer && (
              <p className="sponsor-offer-terms">
                {`*${offer.conditions}`}{" "}
                <ProviderLink href={getGoUrl(provider, { clickref: `${ownSource}:terms`, ad: offer.ad, page: offer.page })} provider={provider} source={`${ownSource}:terms`} className="sponsor-offer-link">Offer terms</ProviderLink>
              </p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
