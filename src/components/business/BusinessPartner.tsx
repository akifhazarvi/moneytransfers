import Image from "next/image";
import ProviderLink from "@/components/ProviderLink";
import ConversionImpression from "@/components/ConversionImpression";
import { trackedProviderHref } from "@/lib/affiliate";
import { trackedProviderLinkProps } from "@/lib/link-eligibility";

// Both links go through /go/taptap-send (?site=business), so they carry TapTap's
// ref=sendmoneycompare and count like any other TapTap click. Until 2026-12-13
// they pointed straight at business.taptapsend.com: a paid placement whose
// clicks TapTap could not attribute to us.
const BUSINESS_HOME = "https://business.taptapsend.com/";
const BUSINESS_FAQ = "https://business.taptapsend.com/faq";

export default function BusinessPartner({ source }: { source: string }) {
  return <aside className="business-partner" aria-label="Sponsored: TapTap Send Business">
    <ConversionImpression source={source} corridor="business" />
    <div><Image src="/logos/taptap-send.png" alt="" width={48} height={48} /><span className="conversion-sponsored">Sponsored</span></div>
    <div><p className="business-eyebrow">Partner spotlight</p><h2>Explore TapTap Send Business</h2><p>Check supported business types, destinations and transfer limits before opening an account.</p><a {...(trackedProviderLinkProps(BUSINESS_FAQ, `${source}:faq`) ?? { href: BUSINESS_FAQ, target: "_blank", rel: "noopener noreferrer" })}>Read the business FAQs ↗</a></div>
    <ProviderLink href={trackedProviderHref(BUSINESS_HOME, source) ?? BUSINESS_HOME} provider="taptap-send" source={source} corridor="business" className="conversion-button conversion-button--accent">Explore business payments <span aria-hidden="true">↗</span></ProviderLink>
    <p className="business-partner-disclosure">Paid partner placement. Separate from the providers scored in our comparison; sponsorship does not change their ranking. This link opens TapTap Send’s business service.</p>
  </aside>;
}
