import HomeTransferPaths from "@/components/HomeTransferPaths";
import WrappedPromo from "@/components/wrapped/WrappedPromo";
import "@/app/home.css";
import InstallSlot from "@/components/pwa/InstallSlot";
import Link from "@/components/EligibleLink";
import { compareHashHref } from "@/lib/link-eligibility";
import Image from "next/image";
import Container from "@/components/Container";
import Card from "@/components/Card";
import RatingBadge from "@/components/RatingBadge";
import HeroConverterCard from "@/components/HeroConverterCard";
import MobileScrollNav from "@/components/MobileScrollNav";
import YouTubeEmbed from "@/components/YouTubeEmbed";
import LazyHomeDynamicSection from "@/components/LazyHomeDynamicSection";
import SponsorFeature from "@/components/SponsorFeature";
import { featuredSponsorship } from "@/data/sponsorships";
import { sponsorFeatureRoutes } from "@/lib/sponsor-feature";
import { HomeSelectionProvider } from "@/components/HomeSelectionContext";
import MobileDetailsRail from "@/components/MobileDetailsRail";
import { HIDDEN_PROVIDER_SLUGS, providers } from "@/data/providers";
import { getAlternates } from "@/lib/i18n-metadata";
import { seoDescription } from "@/lib/seo-title";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_GEO_CONFIG } from "@/data/geo-corridors";
import { COVERAGE } from "@/lib/site-stats";
import ProviderLink from "@/components/ProviderLink";
import { getGoUrl } from "@/lib/affiliate";
import { CONSISTENCY_INDEX, CONSISTENCY_ROWS, TOP_LEADER } from "@/lib/consistency-index";
import { MEASURED_MARKUPS } from "@/lib/remittance-cost-index";
import { computeBankVsAppIndex } from "@/lib/bank-vs-app-index";

/**
 * What we can honestly say about Wise being "Best Rate".
 *
 * The card used to read "Consistently the lowest total cost for most
 * corridors", which the site own consistency index contradicts: Wise leads 44
 * of 212 comparable corridors — a fifth — with Ria and TapTap Send on 40 each.
 * The superlative is emitted only while Wise is actually the top leader, so a
 * scrape that reorders the table degrades the sentence instead of falsifying
 * it.
 */
const taptapLed = CONSISTENCY_ROWS.find((r) => r.providerSlug === "taptap-send")?.corridorsLed ?? 0;
/**
 * Where a listed provider stands by corridors led, and whether it quotes the
 * most routes. Rule 5: who leads the most is data. The TapTap card said
 * "second only to Wise" by hand from October, while TapTap led 76 corridors
 * and Wise 20 (SEO audit 2026-12-18). Hidden providers are not ranked.
 */
const listedRows = CONSISTENCY_ROWS.filter((r) => !HIDDEN_PROVIDER_SLUGS.has(r.providerSlug));
function leadStanding(slug: string): string {
  const byLed = [...listedRows].sort((a, b) => b.corridorsLed - a.corridorsLed);
  const i = byLed.findIndex((r) => r.providerSlug === slug);
  return i === 0 ? ", more than any other provider" : i === 1 ? ` — second only to ${byLed[0].providerName}` : "";
}
const widestFootprint = [...listedRows].sort((a, b) => b.corridorsQuoted - a.corridorsQuoted)[0]?.providerSlug;
const wiseMarkup = MEASURED_MARKUPS.get("wise");
const wiseRow = CONSISTENCY_ROWS.find((r) => r.providerSlug === "wise");
const wiseLeadClaim = wiseRow
  ? `Cheapest on ${wiseRow.corridorsLed} of the ${CONSISTENCY_INDEX.comparableCorridors} corridors we can compare${
      CONSISTENCY_ROWS[0]?.providerSlug === "wise" ? ", more than any other provider" : ""
    } — no single provider wins everywhere.`
  : "No single provider is cheapest everywhere — compare your exact transfer.";

/**
 * The four highest-traffic guides, by GA4 pageviews over the 90 days to
 * 2026-09-11: best-money-transfer-services (372), swift-codes-explained (365),
 * revolut-foreign-transaction-fees-2026 (227), how-to-send-money-abroad (181).
 *
 * Google contributes almost none of that — GSC shows 11 impressions across the
 * whole /guides family in the same window — so the ranking is Bing, AI
 * assistants and direct. Re-pull GA4 before changing a slot; the footer's
 * Resources column carries the same four so the two link sets cannot drift.
 */
const TOP_GUIDES = [
  {
    href: "/guides/best-money-transfer-services",
    title: "Best money transfer services",
    blurb: "Who is actually cheapest, who reaches furthest, and where each one costs you.",
    cta: "Read the guide",
  },
  {
    href: "/guides/swift-codes-explained",
    title: "What is a SWIFT code?",
    blurb: "How to find your bank's BIC, and what each of the 8-11 characters means.",
    cta: "Find your code",
  },
  {
    href: "/guides/revolut-foreign-transaction-fees-2026",
    title: "Revolut foreign transaction fees",
    blurb: "Where the \u201czero fee\u201d claim stops \u2014 weekend markups, limits and card charges.",
    cta: "See the fees",
  },
  {
    href: "/guides/how-to-send-money-abroad",
    title: "How to send money abroad",
    blurb: "Five ways to move money internationally, ranked on cost and speed.",
    cta: "Compare methods",
  },
];

const featuredProviderSlugs = ["wise", "remitly", "western-union", "moneygram", "revolut"];
const featuredProviders = featuredProviderSlugs
  .map((slug) => providers.find((p) => p.slug === slug)!)
  .filter(Boolean);

// Tight 10-link corridor rail. The homepage is the ONLY page on this site that
// Google has indexed — verified 2026-09-10 by URL Inspection, where everything
// else came back "Crawled - currently not indexed" or "URL is unknown to
// Google" — so these ten links are the entire crawl-equity budget for the
// corridor family. They have to be spent on pages worth indexing.
//
// The previous five long-tail slots were chosen in May because they were then
// the only /send-money/* slugs Google indexed. That premise is dead: across the
// 90 days to 2026-09-08, denmark-to-colombia, denmark-to-malaysia,
// greece-to-poland, ireland-to-bangladesh and singapore-to-philippines earned
// ZERO Google impressions between them — and greece-to-poland is noindex, so one
// of the ten slots pointed at a page Google is explicitly told to drop.
//
// All ten are now head-term corridors from HEAD_CORRIDOR_SLUGS: high commercial
// intent, indexable, and already in the sitemap, so the homepage link and the
// sitemap entry finally point the same way. See project_home_links_audit_may21.
// from/to: where a route's page is not Google-eligible, its pill opens the
// comparison for the pair instead (CLAUDE.md rule 14).
const TOP_CORRIDORS: { slug: string; label: string; flag: string; from: string; to: string }[] = [
  { slug: "usa-to-india", label: "USA → India", flag: "🇮🇳", from: "USD", to: "INR" },
  { slug: "usa-to-mexico", label: "USA → Mexico", flag: "🇲🇽", from: "USD", to: "MXN" },
  { slug: "usa-to-philippines", label: "USA → Philippines", flag: "🇵🇭", from: "USD", to: "PHP" },
  { slug: "usa-to-pakistan", label: "USA → Pakistan", flag: "🇵🇰", from: "USD", to: "PKR" },
  { slug: "uk-to-india", label: "UK → India", flag: "🇮🇳", from: "GBP", to: "INR" },
  { slug: "uk-to-pakistan", label: "UK → Pakistan", flag: "🇵🇰", from: "GBP", to: "PKR" },
  { slug: "uk-to-nigeria", label: "UK → Nigeria", flag: "🇳🇬", from: "GBP", to: "NGN" },
  { slug: "uae-to-india", label: "UAE → India", flag: "🇮🇳", from: "AED", to: "INR" },
  { slug: "uae-to-pakistan", label: "UAE → Pakistan", flag: "🇵🇰", from: "AED", to: "PKR" },
  { slug: "saudi-arabia-to-india", label: "Saudi Arabia → India", flag: "🇮🇳", from: "SAR", to: "INR" },
];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "metadata" });

  const SITE_URL = "https://sendmoneycompare.com";
  const ogUrl = locale === "en" ? SITE_URL : `${SITE_URL}/${locale}`;

  return {
    title: { absolute: t("title") },
    description: seoDescription(t("description")),
    keywords: t("keywords"),
    openGraph: {
      title: t("title"),
      description: t("description"),
      type: "website",
      url: ogUrl,
      images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "SendMoneyCompare — Compare International Money Transfers" }],
    },
    alternates: getAlternates("", locale),
  };
}

export default async function Home({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  // Default to USD — geo personalization handled client-side via ComparisonWidget
  const geoConfig = DEFAULT_GEO_CONFIG;
  // The featured sponsor unit in the hero, for every visitor (sponsorships.ts
  // `featured`): the page's one sponsored unit, so the comparison below then
  // carries no sponsor card, TapTap's included. Skipped if no priority route
  // clears the quality bar.
  const feature = featuredSponsorship();
  const featureRoutes = feature ? sponsorFeatureRoutes(feature) : [];
  const featured = feature && featureRoutes.some((r) => r.quote) ? feature : undefined;

  const [tHero, tTrust, tHow, tBest, tFaq, tWhy] = await Promise.all([
    getTranslations({ locale, namespace: "hero" }),
    getTranslations({ locale, namespace: "trust" }),
    getTranslations({ locale, namespace: "howItWorks" }),
    getTranslations({ locale, namespace: "bestProviders" }),
    getTranslations({ locale, namespace: "faq" }),
    getTranslations({ locale, namespace: "whyTrust" }),
  ]);

  // Bank vs transfer-service cost on 1,000, from the same index as
  // /guides/bank-vs-app-transfer-cost-2026. The answers said "banks add a
  // 3–5% markup plus a $25–$50 wire fee" and "specialists cost under 1%";
  // measured medians (fee + markup) were 2.94% and 1.88% on 2026-10-15.
  const bankVsApp = computeBankVsAppIndex();
  const bankFigures = {
    bvaRoutes: bankVsApp.corridorCount,
    bankMedian: `${bankVsApp.bankMedianCostPct.toFixed(1)}%`,
    appMedian: `${bankVsApp.appMedianCostPct.toFixed(1)}%`,
    bankVsCheapest: `${bankVsApp.bankVsCheapestMedianPct.toFixed(1)}%`,
    bankPer1k: Math.round(bankVsApp.bankMedianCostPct * 10),
    appPer1k: Math.round(bankVsApp.appMedianCostPct * 10),
  };

  const faqs = [
    { q: tFaq("q1"), a: tFaq("a1", bankFigures) },
    { q: tFaq("q2"), a: tFaq("a2") },
    { q: tFaq("q3"), a: tFaq("a3") },
    { q: tFaq("q4"), a: tFaq("a4") },
    { q: tFaq("q5"), a: tFaq("a5") },
    // "Wise consistently ranks highest" was an adjective nothing measures; the
    // answer now states the consistency index's leader, recomputed every build.
    { q: tFaq("q6"), a: tFaq("a6", { leader: TOP_LEADER.providerName, led: TOP_LEADER.corridorsLed, corridors: CONSISTENCY_INDEX.comparableCorridors }) },
    { q: tFaq("q7"), a: tFaq("a7", bankFigures) },
    { q: tFaq("q8"), a: tFaq("a8") },
  ];

  const trustItems = [
    { text: tTrust("providers"), icon: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" },
    { text: tTrust("transparent"), icon: "M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" },
    { text: tTrust("updated"), icon: "M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" },
    { text: tTrust("trusted"), icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" },
  ];

  const steps = [
    { step: "1", title: tHow("step1Title"), desc: tHow("step1Desc") },
    { step: "2", title: tHow("step2Title"), desc: tHow("step2Desc") },
    { step: "3", title: tHow("step3Title"), desc: tHow("step3Desc") },
  ];

  // Organization and WebSite schemas are emitted by [locale]/layout.tsx — no duplicates here.

  const homePageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Compare Money Transfers — Best Rates & Lowest Fees",
    description: `Compare fees, exchange rates, and delivery times from ${COVERAGE.providers} across ${COVERAGE.corridors}. Collected every 6 hours with live data.`,
    url: "https://sendmoneycompare.com",
    isPartOf: { "@id": "https://sendmoneycompare.com/#website" },
    about: { "@id": "https://sendmoneycompare.com/#organization" },
  };

  const homeBreadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://sendmoneycompare.com" },
    ],
  };

  const homeVideoSchema = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: "Wise vs Remitly vs WorldRemit: Which is Actually Cheapest?",
    description: "Head-to-head comparison of Wise, Remitly, and WorldRemit on a $1,000 international transfer — real fees, exchange rates, and delivery times.",
    thumbnailUrl: ["https://img.youtube.com/vi/AKRQH9xbR18/hqdefault.jpg"],
    uploadDate: "2026-04-19T00:00:00+00:00",
    contentUrl: "https://www.youtube.com/shorts/AKRQH9xbR18",
    embedUrl: "https://www.youtube.com/embed/AKRQH9xbR18",
    duration: "PT1M",
    publisher: { "@id": "https://sendmoneycompare.com/#organization" },
  };

  const homeFaqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homePageSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeBreadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeFaqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeVideoSchema) }}
      />
      {/* ─── HERO + DYNAMIC SECTIONS ─── wrapped in shared selection context */}
      <HomeSelectionProvider defaultFrom="USD" defaultTo={geoConfig.defaultTo} defaultAmount={geoConfig.defaultAmount}>
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-grid">
            <div className="home-hero-copy">
              <p className="home-eyebrow">International money transfers, made clearer</p>
              <h1 id="home-title">{tHero("title")} <span>{tHero("titleHighlight")}</span></h1>
              {/* One line on purpose: below 900px the copy stacks above the
                  converter, and a 200-character coverage sentence (Okara #77)
                  pushed it ~80px down on phones. The counts are in the trust
                  strip and FAQ on this page. */}
              <p className="home-hero-description">Compare fees and exchange rates. See what your recipient gets.</p>
              <ul className="home-hero-assurances" aria-label="About this comparison"><li>Free to compare</li><li>No account needed</li><li>Fees and rates together</li></ul>
              <Link className="home-method-link" href="/methodology">How we compare providers <span aria-hidden="true">↗</span></Link>
            </div>
            <div className="home-hero-tool">
              <div className="home-tool-heading"><span>Start with your transfer</span><span>01 / Compare</span></div>
              <HeroConverterCard defaultFrom="USD" defaultTo={geoConfig.defaultTo} defaultAmount={geoConfig.defaultAmount} />
            </div>
          </div>
          {featured && (
            <div className="home-hero-sponsor">
              <SponsorFeature sponsorship={featured} surface="home" routes={featureRoutes} />
            </div>
          )}
        </section>

      {/* ─── BEST ROUTES + LIVE EXAMPLE — reactive to widget selection ─── */}
        <LazyHomeDynamicSection featuredSponsor={featured?.provider} />
      </HomeSelectionProvider>
      <Container><InstallSlot placement="home-after-comparison" /><HomeTransferPaths /></Container>
      {/* The year in review, one strip under the comparison (owner 2026-12-13). */}
      <Container><WrappedPromo /></Container>

      {/* ─── TRUST STRIP + WHY TRUST US — collapsed on mobile to keep Send CTAs near the fold ─── */}
      <MobileDetailsRail label={`Why trust SendMoneyCompare`}>
      <section className="bg-[var(--color-surface)] border-b border-[var(--color-outline)] py-6 sm:py-12">
        <Container>
          {/* Top row — quick chips (mobile: scroll, desktop: row) */}
          <div className="flex sm:hidden items-center gap-2 overflow-x-auto -mx-4 px-4 scrollbar-hide mb-5 home-scroll-x">
            {trustItems.map((item) => (
              <span key={item.text} className="shrink-0 inline-flex items-center gap-1.5 text-2xs font-medium text-[var(--color-on-surface-variant)] bg-[var(--color-surface-dim)] rounded-full px-3 py-1.5 border border-[var(--color-outline)]">
                <svg className="w-3 h-3 text-[var(--color-success)] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                {item.text}
              </span>
            ))}
            <a
              href="https://www.trustpilot.com/review/sendmoneycompare.com"
              target="_blank"
              rel="noopener"
              className="shrink-0 inline-flex items-center gap-1.5 text-2xs font-medium text-[var(--color-on-surface-variant)] bg-[var(--color-surface-dim)] rounded-full px-3 py-1.5 border border-[var(--color-outline)]"
            >
              <svg className="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="#00B67A"/>
              </svg>
              Trustpilot
            </a>
          </div>
          <div className="hidden sm:grid grid-cols-2 md:grid-cols-5 gap-6 max-w-4xl mx-auto mb-8">
            {trustItems.map((item) => (
              <div key={item.text} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--color-success-surface,var(--color-primary-surface))] flex items-center justify-center shrink-0 mt-0.5">
                  <svg className="w-4 h-4 text-[var(--color-success,var(--color-primary))]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                  </svg>
                </div>
                <p className="text-sm font-medium text-[var(--color-on-surface)] leading-snug">{item.text}</p>
              </div>
            ))}
            <a
              href="https://www.trustpilot.com/review/sendmoneycompare.com"
              target="_blank"
              rel="noopener"
              className="flex items-start gap-3 group"
            >
              <div className="w-8 h-8 rounded-full bg-[#00B67A]/10 flex items-center justify-center shrink-0 mt-0.5">
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="#00B67A"/>
                </svg>
              </div>
              <p className="text-sm font-medium text-[var(--color-on-surface)] leading-snug group-hover:text-[var(--color-primary)] transition-colors">
                Reviewed on Trustpilot
              </p>
            </a>
          </div>

          {/* Why Trust Us — compressed 2x2 grid (kept for E-E-A-T / AI Overviews) */}
          <div className="max-w-4xl mx-auto pt-6 sm:pt-8 border-t border-[var(--color-outline)]">
            <h2 className="text-base sm:text-lg font-semibold text-[var(--color-on-surface)] text-center mb-4 sm:mb-6">
              {tWhy("title")}
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-5 text-left">
              <div>
                <h3 className="text-2sm sm:text-sm font-semibold text-[var(--color-on-surface)] mb-1">{tWhy("independentTitle")}</h3>
                <p className="text-2xs sm:text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{tWhy("independentDesc")}</p>
              </div>
              <div>
                <h3 className="text-2sm sm:text-sm font-semibold text-[var(--color-on-surface)] mb-1">{tWhy("realDataTitle")}</h3>
                <p className="text-2xs sm:text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{tWhy("realDataDesc")}</p>
              </div>
              <div>
                <h3 className="text-2sm sm:text-sm font-semibold text-[var(--color-on-surface)] mb-1">{tWhy("regulatedTitle")}</h3>
                <p className="text-2xs sm:text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{tWhy("regulatedDesc")}</p>
              </div>
              <div>
                <h3 className="text-2sm sm:text-sm font-semibold text-[var(--color-on-surface)] mb-1">{tWhy("transparentTitle")}</h3>
                <p className="text-2xs sm:text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{tWhy("transparentDesc")}</p>
              </div>
            </div>
          </div>
        </Container>
      </section>
      </MobileDetailsRail>

      {/* ─── 3. HOW IT WORKS — collapsed on mobile ─── */}
      <MobileDetailsRail label="How it works">
      <section id="how-it-works" className="py-6 sm:py-14 bg-[var(--color-surface-dim)]">
        <Container>
          <div className="text-center mb-4 sm:mb-10">
            <h2 className="text-lg sm:text-2xl md:text-h2 font-bold text-[var(--color-on-surface)]">
              {tHow("title")}
            </h2>
            <p className="text-sm sm:text-md text-[var(--color-on-surface-variant)] mt-1.5 sm:mt-3 max-w-xl mx-auto">
              {tHow("subtitle")}
            </p>
          </div>
          {/* Mobile: compact horizontal steps */}
          <div className="flex sm:hidden gap-3 overflow-x-auto -mx-4 px-4 scrollbar-hide snap-x snap-mandatory home-scroll-x">
            {steps.map((item) => (
              <div key={item.step} className="snap-start shrink-0 w-[75vw] ws-card p-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="ws-tile ws-tile-sky w-7 h-7 rounded-[9px] text-xs font-bold">
                    {item.step}
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--color-on-surface)]">{item.title}</h3>
                </div>
                <p className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
          {/* Desktop: card grid */}
          <div className="hidden sm:grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {steps.map((item) => (
              <div key={item.step} className="ws-card ws-card-interactive p-7">
                <div className="ws-tile ws-tile-sky w-10 h-10 text-md font-bold mb-5">
                  {item.step}
                </div>
                <h3 className="text-base font-semibold text-[var(--color-on-surface)] mb-2">{item.title}</h3>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      </MobileDetailsRail>

      {/* ─── PROVIDERS — Top + By Use Case + All Reviewed + Comparisons.
           Collapsed on mobile so live results stay closer to the fold;
           preserved in DOM for internal link equity (per May 20 audit). ─── */}
      <MobileDetailsRail label="Top providers, reviews & comparisons">
      <section id="providers" className="py-8 sm:py-14">
        <Container>
          <div className="text-center mb-6 sm:mb-10">
            <h2 className="text-xl sm:text-2xl md:text-h2 font-bold text-[var(--color-on-surface)]">
              {tBest("title")}
            </h2>
            <p className="text-sm sm:text-md text-[var(--color-on-surface-variant)] mt-1.5 sm:mt-3 max-w-xl mx-auto">
              {tBest("subtitle")}
            </p>
          </div>
          {/* Mobile: horizontal scroll */}
          <div className="flex sm:hidden gap-2.5 overflow-x-auto -mx-4 px-4 scrollbar-hide snap-x snap-mandatory home-scroll-x">
            {featuredProviders.map((provider) => (
              <Link key={provider.slug} href={`/companies/${provider.slug}`} className="snap-start shrink-0 w-[65vw] block p-3.5 rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] transition-all">
                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-9 h-9 rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0">
                    <Image src={provider.logo} alt={`${provider.name} logo`} width={36} height={36} className="w-full h-full object-contain p-1" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--color-on-surface)]">{provider.name}</h3>
                    <RatingBadge rating={provider.rating} label={provider.ratingLabel} size="sm" />
                  </div>
                </div>
                <p className="text-2xs text-[var(--color-on-surface-variant)] line-clamp-2 mb-2">{provider.description}</p>
                <div className="flex items-center gap-3 text-2xs text-[var(--color-on-surface-variant)]">
                  <span>{provider.supportedCountries}+ countries</span>
                  <span className="text-[var(--color-outline)]">&middot;</span>
                  <span>{provider.transferSpeed}</span>
                </div>
              </Link>
            ))}
          </div>
          {/* Desktop: grid */}
          <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-5xl mx-auto">
            {featuredProviders.map((provider) => (
              <Card key={provider.slug} href={`/companies/${provider.slug}`}>
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0 relative">
                    <Image
                      src={provider.logo}
                      alt={`${provider.name} logo`}
                      width={48}
                      height={48}
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                  <div>
                    <h3 className="text-md font-semibold text-[var(--color-on-surface)]">{provider.name}</h3>
                    <RatingBadge rating={provider.rating} label={provider.ratingLabel} />
                  </div>
                </div>
                <p className="text-2sm text-[var(--color-on-surface-variant)] line-clamp-2 mb-3">{provider.description}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-[var(--color-surface-dim)] rounded-lg px-2.5 py-1.5">
                    <span className="text-[var(--color-on-surface-variant)]">{tBest("countries")} </span>
                    <span className="font-semibold text-[var(--color-on-surface)]">{provider.supportedCountries}+</span>
                  </div>
                  <div className="bg-[var(--color-surface-dim)] rounded-lg px-2.5 py-1.5">
                    <span className="text-[var(--color-on-surface-variant)]">{tBest("speed")} </span>
                    <span className="font-semibold text-[var(--color-on-surface)]">{provider.transferSpeed}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          {/* Sub-section: Best by Need (stacked under Top Providers) */}
          <div className="mt-10 sm:mt-14 pt-8 sm:pt-10 border-t border-[var(--color-outline)]">
            <div className="text-center mb-5 sm:mb-8">
              <h3 className="text-lg sm:text-xl font-semibold text-[var(--color-on-surface)]">
                Best by use case
              </h3>
              <p className="text-2sm sm:text-sm text-[var(--color-on-surface-variant)] mt-1.5 max-w-xl mx-auto">
                No single provider wins every category. Here&apos;s who leads for each use case.
              </p>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 max-w-5xl mx-auto">
              {[
                // "Consistently the lowest total cost for most corridors" was the site
                // contradicting its own dataset: Wise leads 44 of 212 comparable
                // corridors — the most of any provider, but a fifth of them, with Ria
                // and TapTap Send close behind. Derived from the consistency index so
                // the claim tracks the measurement instead of drifting from it.
                // "Best Rate" with "Uses the real mid-market rate with fees from
                // 0.41%" crowned Wise by hand and printed its measured markup
                // median as a fee (rule 5). Wise's own claim is attributed, our
                // figure is read from the index.
                { badge: "Low markup", provider: "Wise", reason: `Wise says it uses the mid-market rate${wiseMarkup ? `; we measure a ${wiseMarkup.markupMedianPct.toFixed(2)}% median markup across ${wiseMarkup.corridors} corridors, plus its fee` : ""}. ${wiseLeadClaim}`, slug: "wise", href: "/companies/wise", color: "var(--color-primary)" },
                { badge: "Fastest", provider: "Remitly", reason: "Express transfers arrive in minutes on major corridors, across a 175+ country network. Guaranteed delivery times with a money-back promise.", slug: "remitly", href: "/companies/remitly", color: "var(--color-success)" },
                { badge: "Cash Pickup", provider: "Western Union", reason: "350,000+ agent locations worldwide. Best option when your recipient doesn't have a bank account.", slug: "western-union", href: "/companies/western-union", color: "var(--color-warning)" },
                { badge: "Large Transfers", provider: "OFX", reason: "Zero transfer fees on all amounts. Dedicated dealer support and competitive rates for transfers over $10,000.", slug: "ofx", href: "/companies/ofx", color: "var(--color-primary)" },
                { badge: "Multi-Currency", provider: "Revolut", reason: "Hold, convert and send in 30+ currencies, with no Revolut exchange fee on weekdays inside your plan's allowance.", slug: "revolut", href: "/companies/revolut", color: "var(--color-success)" },
                // MoneyGram held this slot on "trusted since 1940" while leading 0 of the 216
                // comparable corridors; TapTap took it on the data. Its standing and
                // footprint are computed. "Free above $250" went (TapTap charged $1.99 on
                // $1,000 USD→INR on 2026-12-18), as did "95% arrive in under 3 minutes",
                // TapTap's own statistic printed as ours (rule 5).
                { badge: "Widest Coverage", provider: "TapTap Send", reason: `Cheapest on ${taptapLed} corridors${leadStanding("taptap-send")}${widestFootprint === "taptap-send" ? ", across the widest footprint we measure" : ""}.`, slug: "taptap-send", href: "/companies/taptap-send", color: "var(--color-success)" },
              ].map((item) => (
                // A card, not a single <Link>: the homepage carried ZERO affiliate
                // links, so every one of these sent a ready-to-send visitor to a
                // review instead. The name still opens the review — top of funnel is
                // where research belongs — and the action sits beside it. An <a>
                // cannot nest inside a <Link>, hence the wrapper is a div.
                <div
                  key={item.provider}
                  className="group flex flex-col p-3 sm:p-5 rounded-xl sm:rounded-2xl bg-[var(--color-surface)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-lg)] hover:-translate-y-0.5 transition-all"
                >
                  <span
                    className="inline-block self-start text-2xs sm:text-2xs font-semibold uppercase tracking-wide px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full mb-2 sm:mb-3"
                    style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)`, color: item.color }}
                  >
                    {item.badge}
                  </span>
                  <Link
                    href={item.href}
                    className="text-sm sm:text-base font-semibold text-[var(--color-on-surface)] mb-1 sm:mb-1.5 hover:text-[var(--color-primary)]"
                  >
                    {item.provider}
                  </Link>
                  <p className="text-2xs sm:text-2sm text-[var(--color-on-surface-variant)] leading-relaxed line-clamp-2 sm:line-clamp-none">
                    {item.reason}
                  </p>
                  <ProviderLink
                    href={getGoUrl(item.slug)}
                    provider={item.slug}
                    source="home_best_by_need"
                    className="mt-3 inline-flex items-center justify-center self-start h-11 px-4 rounded-full border border-[var(--color-success-dark)] text-[var(--color-success-dark)] text-2sm font-semibold hover:bg-[var(--color-success-surface)] transition-colors"
                  >
                    Send with {item.provider}
                  </ProviderLink>
                </div>
              ))}
            </div>
          </div>

          {/* ── Top corridors — replaces prior 25-link comparisons rail and ──
              16-link reviews rail. May 21 GSC audit showed all 41 of those links
              had 0 impressions/28d (deindex aftermath). This tight 10-link rail
              concentrates home-page authority on 5 head-term corridors that
              need re-index + 5 long-tail corridors currently earning impressions.
              See memory: project_home_links_audit_may21. */}
          <div className="mt-10 sm:mt-14 pt-8 sm:pt-10 border-t border-[var(--color-outline)]">
            <div className="text-center mb-5 sm:mb-8">
              <h3 className="text-lg sm:text-xl font-semibold text-[var(--color-on-surface)]">
                Top corridors
              </h3>
              <p className="text-2sm sm:text-sm text-[var(--color-on-surface-variant)] mt-1.5 max-w-xl mx-auto">
                The routes our users compare most. Live rates, fees and speed for each.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-2.5 max-w-5xl mx-auto">
              {TOP_CORRIDORS.map(({ slug, label, flag, from, to }) => (
                <Link
                  key={slug}
                  href={`/send-money/${slug}`}
                  fallbackHref={compareHashHref(from, to)}
                  className="text-2sm sm:text-sm px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-full bg-[var(--color-surface)] shadow-[var(--shadow-xs)] text-[var(--color-on-surface)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 hover:text-[var(--color-primary)] transition-all text-center truncate"
                >
                  <span className="mr-1.5" aria-hidden="true">{flag}</span>{label}
                </Link>
              ))}
            </div>
            {/* /send-money no longer lists every corridor (round-3 brief §4.4),
                so "Browse all corridors" became untrue; the anchor now says
                what the page does. */}
            <p className="text-center mt-5 sm:mt-6 text-sm text-[var(--color-on-surface-variant)]">
              Sending somewhere else?{" "}
              <Link href="/send-money" className="font-medium text-[var(--color-primary)] hover:underline">
                Compare money transfer providers by country
              </Link>
              , at the amount you plan to send.
            </p>
          </div>
        </Container>
      </section>
      </MobileDetailsRail>

      {/* ─── MOST-READ GUIDES — the four highest-traffic guides on the site.
           Replaced the three "From our data" cards on 2026-09-12: the homepage
           block now points at the pages people actually read (GA4 pageviews,
           90d to 2026-09-11) rather than at three research/tool pages, which
           keep their footer links. Picks are data-gated — re-pull GA4 before
           swapping one, do not swap on taste. ─── */}
      <section className="py-8 sm:py-12 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
        <Container>
          <div className="text-center mb-6 max-w-2xl mx-auto">
            <h2 className="text-xl sm:text-2xl font-bold text-[var(--color-on-surface)] tracking-tight">
              Useful guides for your next transfer
            </h2>
            <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
              Understand the costs, explore your options, and prepare before you send.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {TOP_GUIDES.map((g) => (
              <Link
                key={g.href}
                href={g.href}
                className="block rounded-2xl p-5 bg-[var(--color-surface-dim)] ring-1 ring-[var(--color-outline)]/60 hover:ring-[var(--color-primary-light)] transition-colors"
              >
                <p className="text-sm font-bold text-[var(--color-on-surface)]">{g.title}</p>
                <p className="mt-1 text-xs text-[var(--color-on-surface-variant)]">{g.blurb}</p>
                <span className="mt-2 inline-block text-xs font-semibold text-[var(--color-primary)]">{g.cta} →</span>
              </Link>
            ))}
          </div>
          <div className="mt-5 text-center">
            <Link href="/guides" className="text-sm font-semibold text-[var(--color-primary)] hover:underline">
              All guides &rarr;
            </Link>
          </div>
        </Container>
      </section>

      {/* ─── FAQ — collapsed on mobile; FAQPage schema preserved in DOM ─── */}
      <MobileDetailsRail label="Frequently asked questions">
      <section id="faq" className="py-8 sm:py-14 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
        <Container>
          <div className="max-w-3xl mx-auto">
            <h2 className="text-xl sm:text-2xl md:text-h2 font-bold text-[var(--color-on-surface)] text-center mb-6 sm:mb-10">
              {tFaq("title")}
            </h2>
            <div className="divide-y divide-[var(--color-outline)]">
              {faqs.map((faq, i) => (
                <details key={faq.q} className="group py-5">
                  <summary className="faq-question flex items-center justify-between cursor-pointer list-none text-md font-semibold text-[var(--color-on-surface)] hover:text-[var(--color-primary)] transition-colors min-h-[48px]">
                    {faq.q}
                    <svg
                      className="w-5 h-5 shrink-0 ml-4 text-[var(--color-on-surface-variant)] group-open:rotate-180 transition-transform"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </summary>
                  <div className="mt-3 pr-8 space-y-4">
                    <p className="faq-answer text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                      {faq.a}
                    </p>
                    {i === 5 && (
                      <div className="pt-2">
                        <p className="text-2sm font-medium text-[var(--color-on-surface)] mb-2">
                          Watch: Wise vs Remitly vs WorldRemit on a $1,000 transfer
                        </p>
                        <div className="max-w-[280px]">
                          <YouTubeEmbed
                            videoId="AKRQH9xbR18"
                            title="Wise vs Remitly vs WorldRemit: Which is Actually Cheapest?"
                            shorts
                          />
                        </div>
                      </div>
                    )}
                    {i === 0 && (
                      <p className="text-2sm text-[var(--color-on-surface-variant)]">
                        Travelling instead of sending money home?{" "}
                        <Link href="/travel" className="text-[var(--color-primary)] hover:underline font-medium">
                          See our country travel guides &rarr;
                        </Link>
                      </p>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>
      </MobileDetailsRail>

      {/* FAQPage rich results restricted to government/healthcare since Aug 2023. FAQ content still rendered on page. */}

      {/* The sponsored TapTap card moved up into HomeDynamicSection (2026-09-30):
          last on the page it sat ~2,500px down, and it quoted USD→INR whatever
          route the reader had picked. It now sits above the live table,
          priced on the selected route. */}

      {/* Mobile back-to-top + section label */}
      <MobileScrollNav
        sections={[
          { id: "best-routes", label: "Best Routes" },
          { id: "how-it-works", label: "How It Works" },
          { id: "providers", label: "Providers" },
          { id: "faq", label: "FAQ" },
        ]}
      />
    </>
  );
}
