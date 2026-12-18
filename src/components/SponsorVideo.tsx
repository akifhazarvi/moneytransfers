"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { X } from "lucide-react";
import ProviderLink from "@/components/ProviderLink";
import ConversionImpression from "@/components/ConversionImpression";
import SponsorImpression from "@/components/SponsorImpression";
import { getGoUrl } from "@/lib/affiliate";
import { providerLogo } from "@/lib/provider-logo";
import { cookieCountry } from "@/lib/consent";
import { COUNTRY_SEND_CURRENCY, sponsorOffer, videoSponsorship, type Sponsorship } from "@/data/sponsorships";
import { COUNTRY_TO_CURRENCY } from "@/data/geo-corridors";
import { useFeeFreeOnPage } from "@/components/useFeeFreeOnPage";

// Pages that already carry the sponsor's cards, money paths and legal pages.
const EXCLUDED = /^(?:\/[a-z]{2})?(?:\/?$|\/(?:send-money|go|out|privacy|terms|cookies)(?:\/|$))/;
const EVERY = 3; // the 1st, 4th, 7th… eligible page a visitor views
const COUNT_KEY = "smc_svid_n";
const OFF_KEY = "smc_svid";

/**
 * The sponsor's video creative (owner, 2026-12-18: "run this sometimes on
 * different pages as a Western Union ad"): at the end of a content page, for
 * visitors in the sponsor's countries, or every visitor in every country when
 * the sponsorship lists "video" in `everywhere` (owner, the same evening: "make
 * the bar and video global too"), on every third eligible page they view.
 * × hides it for the visit.
 *
 * Never inserted while its place is on screen, so it cannot move what the
 * reader sees (CLS), and never on a page that already shows a sponsored card,
 * the sponsor's or another's: the bar plus one card is the most a page
 * carries. The poster and video are ours and the video loads only on play. A
 * click goes through /go with `ad=` set to the video's Impact creative, and
 * its view is counted for us (ConversionImpression) and for the sponsor
 * (SponsorImpression), each under that creative.
 */
export default function SponsorVideo() {
  const pathname = usePathname();
  const anchor = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<{ path: string; sponsorship: Sponsorship; country: string | null } | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const country = cookieCountry(document.cookie);
      const sponsorship = videoSponsorship(country);
      if (!sponsorship?.video || EXCLUDED.test(pathname)) return setShown(null);
      let due = false;
      try {
        if (sessionStorage.getItem(OFF_KEY) === "0") return setShown(null);
        const n = Number(sessionStorage.getItem(COUNT_KEY) || "0") + 1;
        sessionStorage.setItem(COUNT_KEY, String(n));
        due = n % EVERY === 1;
      } catch { /* private mode: no rotation, no video */ }
      const top = anchor.current?.getBoundingClientRect().top ?? 0;
      const offscreen = top > window.innerHeight + 120;
      // A page already carrying a sponsored card (another sponsor's, or this
      // sponsor's own card) gets no video: the bar plus one card is the most a
      // page carries (owner 2026-12-18: "make sure we haven't overcrowded").
      const cardShown = [...document.querySelectorAll<HTMLElement>("aside[aria-label^='Sponsored: ']:not(.sponsor-bar)")]
        .some((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
      setShown(due && offscreen && !cardShown ? { path: pathname, sponsorship, country } : null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  const close = () => {
    try { sessionStorage.setItem(OFF_KEY, "0"); } catch { /* private mode */ }
    setShown(null);
  };

  const live = shown && shown.path === pathname ? shown : null;
  const video = live?.sponsorship.video;
  // Never the "$0 first-transfer fee" line on a page that already shows the
  // sponsor's quote with no fee (feeFreeMark; SponsorBar has the same rule).
  const feeFreeHere = useFeeFreeOnPage(live?.sponsorship.provider);
  return (
    <div ref={anchor} className="max-w-[1200px] mx-auto px-4 sm:px-6">
      {live && video && (() => {
        const { provider, name, brand } = live.sponsorship;
        // The visitor's own sending currency picks the sponsor's site for their
        // country, as in SponsorBar; the offer follows the visitor's country.
        const from = live.country ? COUNTRY_SEND_CURRENCY[live.country] ?? COUNTRY_TO_CURRENCY[live.country] : undefined;
        const source = `sponsor_${provider}:video:${(live.country ?? "xx").toLowerCase()}`;
        const href = getGoUrl(provider, { ...(from ? { sourceCurrency: from } : {}), clickref: source, ad: video.ad });
        const offer = sponsorOffer(live.sponsorship, null, live.country, feeFreeHere ? 0 : undefined);
        return (
          <aside
            className="sponsor-video sponsor-branded"
            aria-label={`Sponsored: ${name}`}
            data-sponsor={provider}
            data-nosnippet
            style={{ ["--sp-bg" as string]: brand.bg, ["--sp-fg" as string]: brand.fg, ["--sp-btn" as string]: brand.button, ["--sp-btn-fg" as string]: brand.buttonText }}
          >
            <ConversionImpression source={source} corridor="" provider={provider} placement="sponsor_video" />
            <SponsorImpression sponsorship={live.sponsorship} ad={video.ad} />
            <video className="sponsor-video-media" src={video.src} poster={video.poster} preload="none" playsInline controls width={540} height={960} aria-label={video.alt} />
            <div className="sponsor-video-body">
              <div className="sponsor-strip-head">
                <span className="sponsor-logo-tile"><Image src={providerLogo(provider)} alt="" width={30} height={30} /></span>
                <p className="sponsor-strip-name">{name}</p>
                <span className="sponsor-chip">Sponsored</span>
              </div>
              <p className="sponsor-video-headline">{video.headline}</p>
              {offer && <p className="sponsor-offer"><strong>{`${offer.text}*`}</strong></p>}
              <ProviderLink href={href} provider={provider} source={source} corridor="" className="conversion-button sponsor-button sponsor-video-button">{`Send with ${name}`}</ProviderLink>
              <p className="sponsor-video-note">{`Paid placement by ${name}. Our comparisons stay ordered by what your recipient gets.`}</p>
              {offer && (
                <p className="sponsor-offer-terms">
                  {`*${offer.conditions}`}{" "}
                  <ProviderLink href={getGoUrl(provider, { clickref: `${source}:terms`, ad: video.ad, page: offer.page })} provider={provider} source={`${source}:terms`} corridor="" className="sponsor-offer-link">Offer terms</ProviderLink>
                </p>
              )}
              <button type="button" className="sponsor-video-close" aria-label={`Hide the ${name} video`} onClick={close}><X size={16} aria-hidden="true" /></button>
            </div>
          </aside>
        );
      })()}
    </div>
  );
}
