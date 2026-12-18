import type { Metadata } from "next";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { GTAG_INLINE, THEME_INLINE, CLARITY_INLINE, PWA_INLINE } from "@/lib/inline-scripts";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import LazyForexTicker from "@/components/LazyForexTicker";
import ThemeProvider from "@/components/ThemeProvider";
import ErrorBoundary from "@/components/ErrorBoundary";
import LazyAnalytics from "@/components/LazyAnalytics";
import GA4PageviewTracker from "@/components/GA4PageviewTracker";
import WebVitalsReporter from "@/components/WebVitalsReporter";
import ProviderClickDelegate from "@/components/ProviderClickDelegate";
import AiSourceInjector from "@/components/AiSourceInjector";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import TrafficTally from "@/components/TrafficTally";
import PwaManager from "@/components/pwa/PwaManager";
import WelcomeBackManager from "@/components/welcome-back/WelcomeBackManager";
import LiveActivity from "@/components/live-activity/LiveActivity";
import OfflineNotice from "@/components/pwa/OfflineNotice";
import SponsorBar from "@/components/SponsorBar";
import SponsorVideo from "@/components/SponsorVideo";
import { runsEverywhere, sponsoredCountries } from "@/data/sponsorships";
import SiteProviderCrossSell from "@/components/SiteProviderCrossSell";
import { COVERAGE } from "@/lib/site-stats";
import { seoDescription } from "@/lib/seo-title";
import { SOCIAL_PROFILE_URLS } from "@/lib/social-links";

const SITE_URL = "https://sendmoneycompare.com";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  // Prime next-intl's request-locale cache BEFORE any other next-intl API so
  // getRequestConfig (i18n/request.ts) reads the cached locale instead of
  // calling headers() — calling headers() opts the route into dynamic
  // rendering and serves no-store. Must run in generateMetadata too, not just
  // the component body. See https://next-intl.dev/docs/routing/setup#static-rendering
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "metadata" });

  // Single-locale site (en only) since the /es /fr /pt routes were retired.
  const ogLocale = "en_US";

  return {
    // No `template` — see the note in src/app/layout.tsx. It appended a 19-char
    // brand suffix to every child title and pushed 82 pages past Bing's ~85-char
    // limit, where the SERP truncates before the brand shows anyway. `default`
    // still carries the brand for the locale root.
    title: {
      default: t("title"),
      // Identity template — Next requires `template` alongside `default`.
      template: "%s",
    },
    description: seoDescription(t("description")),
    // No site-wide meta keywords (round-4 brief P3): the same list sat on 237
    // pages, and Google does not read the tag.
    other: {
      "citation_title": "SendMoneyCompare — International Money Transfer Comparison",
      "citation_author": "Ahsan Mukhtar",
      "citation_journal_title": "SendMoneyCompare",
      "ai-content-declaration": "human-written, data-verified",
    },
    // Only what is true of every page. A page without its own openGraph
    // inherits this whole object, and with the homepage's url, title and
    // description here /corrections, /banks and /travel shared as "Best Money
    // Transfer Apps (2026)" at https://sendmoneycompare.com (SEO audit
    // 2026-12-18). The homepage sets those three itself.
    openGraph: {
      type: "website",
      locale: ogLocale,
      siteName: "SendMoneyCompare",
      images: [{ url: `${SITE_URL}/opengraph-image`, width: 1200, height: 630, alt: "SendMoneyCompare — Compare International Money Transfers" }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: [`${SITE_URL}/twitter-image`],
    },
    alternates: {
      canonical: locale === "en" ? SITE_URL : `${SITE_URL}/${locale}`,
      languages: {
        "x-default": SITE_URL,
        en: SITE_URL,
      },
    },
  };
}

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: "SendMoneyCompare",
  alternateName: ["Send Money Compare", "SMC"],
  // Explicit Wikidata entity binding (in addition to the sameAs link below) —
  // an unambiguous machine-readable pointer to the Knowledge Graph item.
  identifier: {
    "@type": "PropertyValue",
    propertyID: "Wikidata",
    value: "Q140310099",
  },
  url: SITE_URL,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/logos/sendmoneycompare-logo.png`, width: 512, height: 512 },
  image: `${SITE_URL}/opengraph-image`,
  description:
    `Independent comparison platform for international money transfer services. Compare fees, exchange rates and delivery times from ${COVERAGE.providers} across ${COVERAGE.corridors}.`,
  foundingDate: "2024",
  // The founder of record (owner, 2026-10-29: Ahsan Mukhtar), the same account
  // /about gives — round-4 brief §1.1 asks for one founder story everywhere.
  // `founder`, not the deprecated plural `founders`.
  founder: { "@type": "Person", name: "Ahsan Mukhtar", jobTitle: "Founder & CEO", url: `${SITE_URL}/about/ahsan-mukhtar`, sameAs: "https://www.linkedin.com/in/ahsan-mukhtar/" },
  employee: [
    { "@type": "Person", name: "Awais Imran", jobTitle: "Editor-in-Chief", url: `${SITE_URL}/about/awais-imran`, sameAs: "https://www.linkedin.com/in/awsimran/" },
  ],
  telephone: "+44 7393 367304",
  contactPoint: [
    {
      "@type": "ContactPoint",
      email: "info@sendmoneycompare.com",
      telephone: "+44 7393 367304",
      contactType: "customer service",
      availableLanguage: ["English"],
    },
    {
      "@type": "ContactPoint",
      email: "info@sendmoneycompare.com",
      contactType: "editorial",
      availableLanguage: ["English"],
    },
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: "Denver",
    addressRegion: "CO",
    addressCountry: "US",
  },
  areaServed: "Worldwide",
  knowsAbout: [
    "International money transfers",
    "Remittances",
    "Currency exchange rates",
    "Foreign exchange",
    "Cross-border payments",
    "Wise (TransferWise)",
    "Remitly",
    "Western Union",
    "OFX",
    "SWIFT codes",
    "IBAN validation",
    "Mobile wallets",
    "Stablecoins",
  ],
  sameAs: [
    // Brand entity graph — Google uses these to disambiguate us from other
    // "send money compare" strings. Wikidata leads: it's the structured feed
    // into Google's Knowledge Graph (Q140310099, created 2026-06-21). Trustpilot
    // + Crunchbase outrank our own homepage for the branded query — declaring
    // them all here tells Google they describe the same entity.
    //
    // Every entry must be a profile that exists: a sameAs pointing at a 404
    // asserts an identity we cannot back, on the one property whose whole job
    // is identity. The vanity handles guessed here originally — x.com,
    // twitter.com and github.com/sendmoneycompare, plus
    // linkedin.com/company/sendmoneycompare — all 404, verified 2026-09-18
    // against control accounts returning 200 on the same hosts in the same run
    // (x.com answers 200 even for a nonsense handle, so its 404 is a real
    // signal). Replaced with the accounts that actually exist.
    "https://www.wikidata.org/wiki/Q140310099",
    "https://www.trustpilot.com/review/sendmoneycompare.com",
    "https://www.crunchbase.com/organization/send-money-compare",
    // Facebook / X / LinkedIn / Instagram — single source of truth in
    // src/lib/social-links.ts, shared with the footer's rel="me" links so the
    // JSON-LD entity graph and the crawlable markup never drift.
    ...SOCIAL_PROFILE_URLS,
    // Channel verified 2026-10-18 (200, og:title "SendMoneyCompare").
    "https://www.youtube.com/@SendMoneyCompare",
  ],
  publishingPrinciples: `${SITE_URL}/editorial-policy`,
  correctionsPolicy: `${SITE_URL}/corrections`,
  actionableFeedbackPolicy: `${SITE_URL}/contact`,
  diversityPolicy: `${SITE_URL}/editorial-policy`,
  ethicsPolicy: `${SITE_URL}/editorial-policy`,
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  name: "SendMoneyCompare",
  url: SITE_URL,
  publisher: { "@id": `${SITE_URL}/#organization` },
  // No dateModified (round-4 brief §2.1): a site has no single content date,
  // and the data date it carried changed on every page every day.

};

/**
 * We describe what this site DOES as a `Service`, not a `FinancialService`.
 *
 * FinancialService is a subclass of LocalBusiness, so every validator applies
 * Google's LocalBusiness rules to it — address, and in Semrush's case two more
 * storefront fields. This node ships on every page via the layout, so a single
 * wrong @type produced ~100 of the 141 "invalid structured data" errors in the
 * Sep 2 2026 audit. We are a comparison publisher with no premises and no
 * financial product of our own, so those fields would be fabrications; `Service`
 * carries the same meaning (serviceType + provider + areaServed) with no
 * premises implied. The provider entities we REVIEW keep FinancialService on
 * their own /companies/[slug] pages, where a real headquarters address exists.
 */
const comparisonServiceSchema = {
  "@context": "https://schema.org",
  "@type": "Service",
  "@id": `${SITE_URL}/#service`,
  name: "SendMoneyCompare",
  url: SITE_URL,
  description: `Independent comparison platform for international money transfers. Compare fees, exchange rates and delivery times from ${COVERAGE.providers}.`,
  serviceType: "Money Transfer Comparison",
  areaServed: "Worldwide",
  provider: { "@id": `${SITE_URL}/#organization` },
};

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  // SOFT-404 FIX. The middleware matcher deliberately skips any path containing
  // a dot (`.*\..*`) so static assets bypass next-intl. A request for /foo.xml,
  // /wp-login.php or /rsl.xml therefore never reaches middleware — it lands
  // here with locale="foo.xml" and, unguarded, rendered the homepage at HTTP
  // 200 with `index, follow`. An unbounded set of URLs answering 200 is exactly
  // the low-quality signal we cannot afford while Google is already declining
  // to index the site (533 submitted / 0 indexed on 2026-09-18).
  //
  // Note this is a runtime guard, NOT `dynamicParams = false`. That flag on the
  // root locale segment 404s every child route — verified: /en/send-money died
  // with it set — because the child pages carry their own generateStaticParams.
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);

  // CSP authorizes the two inline scripts below via SHA-256 hashes in
  // src/middleware.ts — no per-request nonce, no `await headers()` call.
  // That's deliberate: a dynamic API call here would force every page into
  // dynamic rendering, which auto-injects `Cache-Control: no-store,
  // must-revalidate` and overrides next.config.ts. Crawlers read that as
  // "do not trust this response" and stop indexing (May 2026 incident).

  const messages = await getMessages({ locale });

  // Only ship namespaces used by client components to reduce JS payload.
  // Server components use getTranslations() directly and don't need these.
  const clientMessages: Record<string, unknown> = {};
  const clientNamespaces = [
    "nav", "cookieConsent", "error", "languageSwitcher",  // layout-level
    "comparisonWidget", "providerCard",                    // shared across pages
    "heroTabs", "homepageConverter", "newsTicker", "liveExample", "bestTransferToday",  // homepage
    "sendMoneyClient",                                     // send-money
    "currencyConverterClient",                             // /currency-converter (restored Jun 2026)
  ];
  for (const ns of clientNamespaces) {
    if ((messages as Record<string, unknown>)[ns]) {
      clientMessages[ns] = (messages as Record<string, unknown>)[ns];
    }
  }

  return (
    <>
      {/* GA4: dataLayer + gtag stub run synchronously so any early event calls
          are buffered. The 150 KB gtag.js library load is deferred until first
          user interaction (scroll/click/input/touch) or a 4 s idle fallback,
          whichever comes first. Shaves ~150 ms of main-thread parse off the
          initial load without losing any events (queued calls flush on load).
          Script body is in src/lib/inline-scripts.ts and authorized via a
          SHA-256 hash in middleware CSP — changing GTAG_INLINE breaks CSP. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: GTAG_INLINE }}
      />
      {/* Plain <script> (not Next's <Script>) — theme init must run before paint.
          Script body is in src/lib/inline-scripts.ts and authorized via a
          SHA-256 hash in middleware CSP. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: THEME_INLINE }}
      />
      {/* Microsoft Clarity (session recordings + heatmaps, project x2rwjue57c).
          Its own async loader fetches the tag from www.clarity.ms after this
          runs, so it never blocks paint. Same string is embedded in the /go +
          /out interstitials so those redirect landing pages are recorded too.
          Authorized by 'unsafe-inline' + clarity.ms hosts in middleware CSP. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: CLARITY_INLINE }}
      />
      {/* PWA install capture — must run at parse time, before hydration, or
          Chrome's one-shot beforeinstallprompt event is missed. See
          PWA_INLINE in src/lib/inline-scripts.ts. */}
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: PWA_INLINE }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(comparisonServiceSchema) }}
      />
      {/* Pass locale, messages, timeZone AND now explicitly. Omitting any of
          these makes NextIntlClientProvider's server entry call getTimeZone()/
          getConfigNow()/getFormats(), each of which reads getConfig() WITHOUT a
          locale → next-intl falls back to headers() → the whole route renders
          dynamically and is served Cache-Control: no-store. Supplying them all
          keeps every page statically renderable (the real fix for the May 2026
          deindex). timeZone is fixed (UTC) and now is build-time — neither
          varies per request. */}
      <NextIntlClientProvider
        locale={locale}
        messages={clientMessages}
        timeZone="UTC"
        now={new Date()}
      >
        <ThemeProvider>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-[var(--color-primary)] focus:text-white focus:px-4 focus:py-2 focus:rounded-lg focus:text-sm focus:font-medium focus:shadow-lg">
            Skip to main content
          </a>
          <Header />
          {/* A running sponsorship's bar (src/components/SponsorBar.tsx): the slot
              exists only during a term, and CSS gives it height from the first
              frame, for the sponsor's countries or, with data-everywhere, for
              every visitor. */}
          {(sponsoredCountries(undefined, true) || runsEverywhere("bar")) && (
            <div className="sponsor-bar-slot" data-countries={sponsoredCountries(undefined, true) || undefined} data-everywhere={runsEverywhere("bar") ? "" : undefined}>
              <SponsorBar />
            </div>
          )}
          <OfflineNotice />
          <main id="main-content" className="min-h-screen pb-10">
            <ErrorBoundary>{children}</ErrorBoundary>
            <SiteProviderCrossSell />
            {(sponsoredCountries() || runsEverywhere("video")) && <SponsorVideo />}
          </main>
          <div data-pwa-install-slot="article-end" className="min-h-px max-w-[1200px] mx-auto px-4 sm:px-6" />
          <Footer />
          <LazyForexTicker />
          <LazyAnalytics />
          <GA4PageviewTracker />
          <WebVitalsReporter />
          <ProviderClickDelegate />
          <AiSourceInjector />
          <CookieConsentBanner />
          <TrafficTally />
          <PwaManager />
          <WelcomeBackManager />
          <LiveActivity />
        </ThemeProvider>
      </NextIntlClientProvider>
    </>
  );
}
