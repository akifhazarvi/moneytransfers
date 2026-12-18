"use client";

import { useRef, useSyncExternalStore, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import ProviderLink from "@/components/ProviderLink";
import ConversionImpression from "@/components/ConversionImpression";
import SponsorImpression from "@/components/SponsorImpression";
import { getGoUrl } from "@/lib/affiliate";
import { providerLogo } from "@/lib/provider-logo";
import { cookieCountry } from "@/lib/consent";
import { COUNTRY_SEND_CURRENCY, barSponsorship, sponsorOffer } from "@/data/sponsorships";
import { COUNTRY_TO_CURRENCY } from "@/data/geo-corridors";
import { useFeeFreeOnPage } from "@/components/useFeeFreeOnPage";

const subscribeNever = () => () => {};

/**
 * The sponsor's bar under the header, on every page, for visitors in its
 * countries (owner, 2026-12-18: "more highlight everywhere"; Western Union:
 * the US and Canada, where its Impact program pays per new customer), or for
 * every visitor in every country when the sponsorship lists "bar" in
 * `everywhere` (owner, the same evening: "make the bar and video global too").
 *
 * Its height is held from the first frame: THEME_INLINE marks
 * <html data-geo> from the geo-country cookie before paint, and
 * `.sponsor-bar-slot` takes the bar's height for the sponsor's countries (or
 * for everyone, `data-everywhere`) unless <html data-sbar-off> (closed this
 * visit, or /go, /out, legal pages), so the bar mounting after hydration moves
 * nothing. × closes it for the visit.
 *
 * Rendered in the browser only (no text in the server HTML: rule 3), and
 * labelled "Sponsored". It never quotes a figure; it names the sponsor and
 * links to it through /go, which tags the click for the sponsor's reports.
 */
export default function SponsorBar() {
  const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [closed, setClosed] = useState(false);
  const country = mounted ? cookieCountry(document.cookie) : null;
  const sponsorship = barSponsorship(country);
  // The page already prints the sponsor's quote with no transfer fee
  // (feeFreeMark): its "$0 fee on your first transfer" would sit above a $0
  // quote (SEO audit 2026-12-18, SXO-04), so the bar says its plain line.
  const feeFreeHere = useFeeFreeOnPage(sponsorship?.provider);
  // The view pixel counts the creative shown when the bar first appears. The
  // offer can drop later (results load, the reader changes route), and a new
  // creative would fire the pixel again for the same placement.
  const pixelAd = useRef<{ ad?: string } | null>(null);
  if (!mounted || closed) return null;
  const root = document.documentElement;
  if (root.hasAttribute("data-sbar-off")) return null;
  if (!sponsorship?.bar) return null;

  const { provider, name, brand } = sponsorship;
  // The visitor's own sending currency picks the sponsor's site for their
  // country (affiliate.ts: Western Union's US, Canadian, UK or Australian
  // site; any other currency lands on its root, which forwards to the
  // reader's own country).
  const from = country ? COUNTRY_SEND_CURRENCY[country] ?? COUNTRY_TO_CURRENCY[country] : undefined;
  const source = `sponsor_${provider}:bar:${(country ?? "xx").toLowerCase()}`;
  // The sponsor's own offer where it covers this visitor's country (US: $0
  // fee on the first online transfer), printed as its claim with a link to its
  // terms; the bar is then counted under the offer's creative at the network.
  const offer = sponsorOffer(sponsorship, null, country, feeFreeHere ? 0 : undefined);
  pixelAd.current ??= { ad: offer?.ad };
  const href = getGoUrl(provider, { ...(from ? { sourceCurrency: from } : {}), clickref: source, ...(offer ? { ad: offer.ad } : {}) });
  const termsHref = offer ? getGoUrl(provider, { clickref: `${source}:terms`, ad: offer.ad, page: offer.page }) : "";
  const close = () => {
    try { sessionStorage.setItem("smc_sbar", "0"); } catch { /* private mode */ }
    root.setAttribute("data-sbar-off", "");
    setClosed(true);
  };

  return (
    <aside
      className="sponsor-bar"
      aria-label={`Sponsored: ${name}`}
      data-sponsor={provider}
      data-nosnippet
      style={{ ["--sp-bg" as string]: brand.bg, ["--sp-fg" as string]: brand.fg, ["--sp-btn" as string]: brand.button, ["--sp-btn-fg" as string]: brand.buttonText }}
    >
      <ConversionImpression source={source} corridor="" provider={provider} placement="sponsor" />
      <SponsorImpression sponsorship={sponsorship} ad={pixelAd.current.ad} />
      <div className="sponsor-bar-inner">
        <span className="sponsor-bar-logo"><Image src={providerLogo(provider)} alt="" width={22} height={22} /></span>
        <div className={offer ? "sponsor-bar-id has-offer" : "sponsor-bar-id"}>
          <p className="sponsor-bar-name">{name}</p>
          <span className="sponsor-bar-tags">
            <span className="sponsor-bar-chip">Sponsored</span>
            {offer?.audience && <span className="sponsor-bar-audience">{offer.audience}</span>}
          </span>
          {offer && <ProviderLink href={termsHref} provider={provider} source={`${source}:terms`} corridor="" className="sponsor-bar-offer-mobile" ariaLabel={`${name}: ${offer.audience ? `${offer.audience}: ` : ""}${offer.short}. ${offer.conditions}`}>{`${offer.short}*`}</ProviderLink>}
        </div>
        {offer ? (
          <p className="sponsor-bar-text" title={offer.conditions}>
            {`${offer.text}*`}{" "}
            <ProviderLink href={termsHref} provider={provider} source={`${source}:terms`} corridor="" className="sponsor-bar-terms">Offer terms</ProviderLink>
          </p>
        ) : (
          <p className="sponsor-bar-text">{country === "US" || country === "CA" ? `Send money from ${country === "CA" ? "Canada" : "the US"} with ${name}` : `Send money abroad with ${name}`}</p>
        )}
        <ProviderLink href={href} provider={provider} source={source} corridor="" className="sponsor-bar-button">Send money</ProviderLink>
        <button type="button" className="sponsor-bar-close" aria-label={`Hide the ${name} bar`} onClick={close}><X size={16} aria-hidden="true" /></button>
      </div>
    </aside>
  );
}
