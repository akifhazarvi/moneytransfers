import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { GTAG_INLINE, THEME_INLINE } from "@/lib/inline-scripts";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ThemeProvider from "@/components/ThemeProvider";
import LazyAnalytics from "@/components/LazyAnalytics";
import GA4PageviewTracker from "@/components/GA4PageviewTracker";
import CookieConsentBanner from "@/components/CookieConsentBanner";
import NotFoundContent from "@/components/NotFoundContent";

/**
 * The 404 Next serves for every URL that matches no route, and for prerendered
 * routes' unknown params (/send-money/<x> under dynamicParams = false, unknown
 * /companies, /guides and /iban slugs). Until 2026-12-13 there was no root
 * not-found, so all of those got Next's built-in page inside the bare root
 * layout: "404: This page could not be found." with no header, footer or way
 * back, two <title>s, `noindex` beside the layout's `index, follow`, and no
 * GA4 — 404s never reached analytics.
 *
 * It renders the site shell the [locale] layout gives every page (header,
 * footer, theme, consent, GA4), at the default locale. setRequestLocale keeps
 * it static: without it next-intl reads headers() to find the locale.
 */
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default async function RootNotFound() {
  setRequestLocale("en");
  const messages = (await getMessages({ locale: "en" })) as Record<string, unknown>;
  const clientMessages: Record<string, unknown> = {};
  for (const ns of ["nav", "cookieConsent", "error", "languageSwitcher"]) {
    if (messages[ns]) clientMessages[ns] = messages[ns];
  }

  return (
    <>
      {/* Same inline scripts as the [locale] layout, authorized by the same
          CSP hashes in src/middleware.ts. */}
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: GTAG_INLINE }} />
      <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_INLINE }} />
      <NextIntlClientProvider locale="en" messages={clientMessages} timeZone="UTC" now={new Date()}>
        <ThemeProvider>
          <Header />
          <main id="main-content" className="min-h-[60vh] pb-10">
            <NotFoundContent />
          </main>
          <Footer />
          <LazyAnalytics />
          <GA4PageviewTracker />
          <CookieConsentBanner />
        </ThemeProvider>
      </NextIntlClientProvider>
    </>
  );
}
