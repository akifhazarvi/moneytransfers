import { seoDescription } from "@/lib/seo-title";
import PolicyLinks from "@/components/PolicyLinks";
import Link from "@/components/EligibleLink";
import Image from "next/image";
import { listableProviders, providers } from "@/data/providers";
import Container from "@/components/Container";
import Card from "@/components/Card";
import PartnerFeatureBlock from "@/components/PartnerFeatureBlock";
import SponsorGeoSwap from "@/components/SponsorGeoSwap";
import SponsorFeature from "@/components/SponsorFeature";
import { featuredSponsorship } from "@/data/sponsorships";
import { sponsorFeatureRoutes } from "@/lib/sponsor-feature";
import RatingBadge from "@/components/RatingBadge";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageByline } from "@/components/PageByline";
import MeasuredRankingTable from "@/components/MeasuredRankingTable";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { MEASURED_MARKUPS } from "@/lib/remittance-cost-index";
import { CONSISTENCY_ROWS } from "@/lib/consistency-index";
import { HUB_CHILD_LINKS } from "@/lib/link-eligibility";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "companies" });
  return {
    title: t("metaTitle"),
    description: seoDescription(t("metaDescription")),
    keywords: t("metaKeywords"),
    alternates: getAlternates("companies", locale),
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: "https://sendmoneycompare.com/companies",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

/**
 * Round-4 brief §0.3 (worksheet 04): a server-rendered ranking of the major
 * providers this hub links (HUB_CHILD_LINKS) — regulator, measured cost and
 * the share of routes each leads. Every figure is measured (rule 7):
 * MEASURED_MARKUPS (median distance from mid-market across the corridors we
 * quote it on) and the consistency index (corridors led ÷ corridors quoted).
 * Fees are left out on purpose: they are charged in each provider's own send
 * currency, so they do not compare across providers (provider-measured.ts).
 */
function measuredRanking() {
  return (HUB_CHILD_LINKS["/companies"] ?? [])
    .flatMap((href) => {
      const slug = href.replace("/companies/", "");
      const p = providers.find((x) => x.slug === slug);
      const m = MEASURED_MARKUPS.get(slug);
      if (!p || !m || m.corridors < 3) return [];
      const c = CONSISTENCY_ROWS.find((r) => r.providerSlug === slug);
      const regulators = p.regulators.filter((r) => r !== "Various");
      return [{
        href,
        name: p.name,
        regulators: regulators.join(", ") + (regulators.length < p.regulators.length ? " and others" : ""),
        medianPct: m.markupMedianPct,
        corridors: m.corridors,
        led: c ? `${c.corridorsLed} of ${c.corridorsQuoted}` : "—",
        leadPct: c && c.corridorsQuoted > 0 ? (c.corridorsLed / c.corridorsQuoted) * 100 : null,
      }];
    })
    .sort((a, b) => a.medianPct - b.medianPct);
}

export default async function CompaniesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "companies" });
  // Sort: specialist transfer providers first (higher rated), then banks
  const sorted = [...listableProviders()].sort((a, b) => {
    const aIsBank = a.paymentMethods.length === 1 && a.paymentMethods[0] === "Bank Transfer" && a.deliveryMethods.length === 1 && (a.exchangeRateMarkup.includes("3%") || a.exchangeRateMarkup.includes("4%") || a.exchangeRateMarkup.includes("5%"));
    const bIsBank = b.paymentMethods.length === 1 && b.paymentMethods[0] === "Bank Transfer" && b.deliveryMethods.length === 1 && (b.exchangeRateMarkup.includes("3%") || b.exchangeRateMarkup.includes("4%") || b.exchangeRateMarkup.includes("5%"));
    if (aIsBank !== bIsBank) return aIsBank ? 1 : -1;
    return b.rating - a.rating;
  });
  // The featured sponsor (sponsorships.ts `featured`), for every visitor: its
  // unit above the list, a "Sponsored" tag on its own card in the list (which
  // keeps its place: paid placement never moves a listing), and no other
  // sponsor card on the page, TapTap's included.
  const feature = featuredSponsorship();
  const featureRoutes = feature ? sponsorFeatureRoutes(feature) : [];
  const featured = feature && featureRoutes.some((r) => r.quote) ? feature : undefined;

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Money Transfer Providers",
    description: "Compare the best international money transfer providers ranked by customer ratings and fees.",
    numberOfItems: sorted.length,
    itemListElement: sorted.slice(0, 10).map((p, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: p.name,
      url: `https://sendmoneycompare.com/companies/${p.slug}`,
    })),
  };

  return (
    <Container className="py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <nav className="text-2sm text-[var(--color-on-surface-variant)] mb-6">
        <Link href="/" className="hover:text-[var(--color-primary)]">Home</Link>
        {" / "}
        <span className="text-[var(--color-on-surface)]">Companies</span>
      </nav>

      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--color-on-surface)] mb-2">{t("heading")}</h1>
      <p className="text-base leading-relaxed text-[var(--color-on-surface-variant)] mb-3 max-w-[60ch]">
        {t("subheading")}
      </p>
      {/* Round-3 QA item 7: a named editor and the hub's content date (its
          sitemap lastmod). Each review carries its own. */}
      <div className="mb-6">
        <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated("/companies")} cadence={null} />
      </div>

      {featured && (
        <div className="mb-6">
          <SponsorFeature sponsorship={featured} surface="companies" routes={featureRoutes} />
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sorted.map((provider) => (
          <Card key={provider.slug} href={`/companies/${provider.slug}`} hub="/companies" className={featured?.provider === provider.slug ? "group sponsor-listing" : "group"}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-14 h-14 rounded-full overflow-hidden shrink-0">
                <Image src={provider.logo} alt={provider.name} width={56} height={56} className="w-full h-full object-contain p-1" />
              </div>
              <div>
                <h2 className="text-base font-medium text-[var(--color-on-surface)]">{provider.name}</h2>
                {featured?.provider === provider.slug && <span className="conversion-sponsored conversion-sponsored--row sponsor-listing-tag">Sponsored</span>}
                <RatingBadge rating={provider.rating} label={provider.ratingLabel} />
              </div>
            </div>

            {/* No summary sentence, speed or fee line (2026-09-25): each was the
                profile's own text, so this hub measured 68% duplicate of the 55
                pages it lists. The profile is one click away. */}

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { label: "Countries", value: `${provider.supportedCountries}+` },
                { label: "Founded", value: String(provider.founded) },
              ].map((stat) => (
                <div key={stat.label} className="bg-[var(--color-surface-dim)] rounded-lg p-2">
                  <p className="text-[var(--color-on-surface-variant)]">{stat.label}</p>
                  <p className="font-medium text-[var(--color-on-surface)]">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 text-[var(--color-primary)] text-2sm font-medium group-hover:underline">
              {t("readFullReview")}{" "}→
            </div>
          </Card>
        ))}
      </div>

      {/* Measured ranking — below the provider cards (owner request, Dec 2026)
          so the companies keep top visibility. Top 5 rows show by default; the
          rest expand client-side, with every row still in the server HTML. */}
      <section aria-labelledby="companies-measured" className="mt-12">
        <h2 id="companies-measured" className="text-lg font-medium text-[var(--color-on-surface)] mb-2">
          Money transfer companies ranked by what we measured
        </h2>
        <p className="text-sm text-[var(--color-on-surface-variant)] mb-4 max-w-[60ch] leading-relaxed">
          The major providers we review, ordered by how far their exchange rate sits from the mid-market rate. That margin
          is a cost you do not see as a fee: on $1,000, each 0.1% of margin is $1 less for your recipient. The last column
          shows how often a provider is the one paying out most, across the routes where several providers compete.
        </p>
        <MeasuredRankingTable
          rows={measuredRanking().map(({ href, name, regulators, medianPct, led, leadPct }) => ({
            href, name, regulators, medianPct, led, leadPct,
          }))}
        />
        <p className="text-xs text-[var(--color-on-surface-variant)] mt-3 max-w-[60ch] leading-relaxed">
          Median margin: the middle of every gap between the provider&rsquo;s rate and the mid-market rate across the
          corridors we collect its quotes on, so one unusual route cannot skew it. Routes it pays most on: the corridors where
          it most often delivered the most, out of the corridors where it competes with others (our{" "}
          <Link href="/provider-consistency" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">consistency index</Link>).
          Transfer fees are not in either figure, because each provider charges them in its own currency. How the quotes are
          collected is set out in our{" "}
          <Link href="/methodology" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">methodology</Link>.
        </p>
      </section>

      {/* Editorial intro for SEO — moved below the grid so the companies get top visibility */}
      <div className="bg-[var(--color-surface-dim)] rounded-2xl border border-[var(--color-outline)] p-6 md:p-8 mt-12">
        <h2 className="text-lg font-medium text-[var(--color-on-surface)] mb-4">
          How we review money transfer companies
        </h2>
        <div className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed space-y-3 max-w-[60ch]">
          <p>
            We independently review every money transfer provider listed on this page. Each review covers exchange rate transparency, fee structures, transfer speed, supported corridors, regulatory status, and real customer ratings from Trustpilot. Our goal is to help you find the right provider for your specific needs — whether you send money regularly or just once.
          </p>
          <p>
            Providers are ranked by their overall Trustpilot rating, which reflects real customer experiences. We also compare their live exchange rates against the mid-market rate to show the true cost of each service. Some providers offer the best rates on specific corridors, while others excel at speed, cash pickup availability, or coverage in emerging markets.
          </p>
          <h3 className="text-md font-medium text-[var(--color-on-surface)] !mt-4">What we evaluate</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li>Exchange rate markup vs. the mid-market rate</li>
            <li>Fee transparency — flat fees, percentage-based, or hidden in the rate</li>
            <li>Transfer speed — from instant to 3–5 business days</li>
            <li>Coverage — number of countries and delivery methods supported</li>
            <li>Regulation — FCA, FinCEN, ASIC, or equivalent licensing</li>
            <li>Customer satisfaction — verified Trustpilot reviews and ratings</li>
          </ul>
        </div>
      </div>

      {/* Cross-links */}
      <div className="mt-12 pt-8 border-t border-[var(--color-outline)]">
        <div className="grid sm:grid-cols-3 gap-8">
          <div>
            <h3 className="text-2sm font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wide mb-3">Compare providers</h3>
            <ul className="space-y-2">
              <li><Link href="/compare" className="text-sm text-[var(--color-primary)] hover:underline">Head-to-head comparisons</Link></li>
              <li><Link href="/send-money" className="text-sm text-[var(--color-primary)] hover:underline">Compare rates calculator</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-2sm font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wide mb-3">Popular corridors</h3>
            <ul className="space-y-2">
              <li><Link href="/send-money/usa-to-india" className="text-sm text-[var(--color-primary)] hover:underline">USA to India</Link></li>
              <li><Link href="/send-money/usa-to-pakistan" className="text-sm text-[var(--color-primary)] hover:underline">USA to Pakistan</Link></li>
              <li><Link href="/send-money/usa-to-europe" className="text-sm text-[var(--color-primary)] hover:underline">USA to Europe</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-2sm font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wide mb-3">Learn more</h3>
            <ul className="space-y-2">
              <li><Link href="/guides" className="text-sm text-[var(--color-primary)] hover:underline">Guides & resources</Link></li>
              <li><Link href="/guides/how-to-send-money-abroad" className="text-sm text-[var(--color-primary)] hover:underline">How to send money abroad</Link></li>
            </ul>
          </div>
        </div>
      </div>

      {/* Paid partner spotlight. This page ranks providers by a blended
          editorial score and was missed by the Sep 18 rollout, which covered
          guides and corridors only. No corridor is in scope, so the no-quote
          variant renders: site-wide measured facts, no per-route numbers. */}
      {!featured && (
        <SponsorGeoSwap surface="companies-hub">
          <PartnerFeatureBlock source="taptap_spotlight:companies" variant="card" />
        </SponsorGeoSwap>
      )}
      <PolicyLinks current="/companies" />
    </Container>
  );
}
