import ExtensionDetailsButton from "@/components/ExtensionDetailsButton";
import CookieSettingsButton from "@/components/CookieSettingsButton";
import Link from "next/link";
import Container from "@/components/Container";
import { isLinkEligible } from "@/lib/link-eligibility";
import { useTranslations } from "next-intl";
import LazyTrustpilot from "@/components/LazyTrustpilot";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import { FOOTER_IBAN_LINKS, FOOTER_SWIFT_LINKS } from "@/data/footer-reference-links";

type TranslatedLink = { href: string; labelKey: string; noFollow?: boolean; label?: string };
type StaticLink = { href: string; label: string };

/**
 * Site footer — on every page, so every link in it is a site-wide link.
 *
 * Round-3 freelance brief §5.1 (owner decision 2026-10-08): the footer links
 * only Google-eligible pages and key sections (CLAUDE.md rule 14). Removed
 * that day: seven /companies/* reviews and six /compare/* head-to-heads
 * (Bing-only, googlebot noindex — 8,151 links site-wide) and
 * /compare-money-transfer (301s to /compare since 2026-10-28, which it links).
 * Every list below also passes through isLinkEligible, so a page withdrawn
 * from Google drops out of the footer on the next build, and one released
 * comes back by being added here.
 */
export default function Footer() {
  const t = useTranslations("footer");

  // ── 4 lean columns, max 5 links each (Apple/Google pattern) ─────────────
  const primaryColumns: { titleKey: string; links: TranslatedLink[] }[] = [
    {
      titleKey: "products",
      links: [
        { href: "/compare", labelKey: "compareMoneyTransfer" },
        { href: "/send-money", labelKey: "sendMoney" },
        { href: "/companies", labelKey: "allReviews" },
        { href: "/exchange-rates", labelKey: "exchangeRatesLink" },
      ],
    },
    {
      // Resources column rebuilt 2026-09-12 from GA4 pageviews (90d to
      // 2026-09-11) — the four most-read guides on the site:
      //   best-money-transfer-services 372, swift-codes-explained 365,
      //   revolut-foreign-transaction-fees-2026 227, how-to-send-money-abroad 181.
      // Replaces the May 2026 Bing-picked five. The homepage block carries the
      // same four; keep the two in step. Every other guide keeps its inbound
      // link from the /guides hub, which indexes them all.
      titleKey: "resources",
      links: [
        { href: "/guides/best-money-transfer-services", labelKey: "bestServicesGuideLink", label: "Best money transfer services" },
        { href: "/guides/swift-codes-explained", labelKey: "swiftCodesGuideLink", label: "What is a SWIFT code?" },
        { href: "/guides/revolut-foreign-transaction-fees-2026", labelKey: "revolutFeesGuideLink", label: "Revolut foreign transaction fees" },
        { href: "/guides/how-to-send-money-abroad", labelKey: "howToSendGuideLink", label: "How to send money abroad" },
        { href: "/guides", labelKey: "guidesHubLink", label: "All guides" },
      ],
    },
    {
      titleKey: "tools",
      links: [
        // Free calculators + crypto cash-out cluster (added 2026-07-03). Literal
        // labels (no i18n key needed — site is EN-only). These are the only
        // inbound links to the new /tools and /cash-out pages, so they anchor
        // the cluster for crawl + equity; keep them here until they earn their
        // own organic inbound and can stand alone.
        { href: "/tools/us-remittance-tax", labelKey: "usRemittanceTax", label: "US remittance tax calculator" },
        { href: "/tools/fx-markup-checker", labelKey: "fxMarkupChecker", label: "FX markup checker" },
        // /currency-converter is submitted to search engines and earns ~1,410
        // Bing impressions + 1,389 AI citations, but had ZERO incoming internal
        // links — reachable only via sitemap.xml (Sep 2 2026 crawl). This is
        // its natural home alongside the other calculators.
        { href: "/currency-converter", labelKey: "currencyConverter", label: "Currency converter" },
        // Provider Consistency Index (added 2026-09-06). New URL with no
        // organic inbound yet, so it is anchored here per the note above —
        // it is also the only crawlable path to the site-wide index, whose
        // per-corridor form is otherwise buried inside 212 corridor pages.
        { href: "/provider-consistency", labelKey: "providerConsistency", label: "Provider consistency index" },
        { href: "/cash-out", labelKey: "cashOutCrypto", label: "Cash out crypto by country" },
        { href: "/iban", labelKey: "ibanLink" },
        { href: "/swift-codes", labelKey: "swiftLink" },
        { href: "/exchange-rates/history", labelKey: "rateHistoryLink" },
        { href: "/business", labelKey: "businessLink" },
      ],
    },
    {
      titleKey: "company",
      links: [
        { href: "/about", labelKey: "aboutLink" },
        { href: "/methodology", labelKey: "methodologyLink" },
        // Research hub (added 2026-09-06). Sits in the E-E-A-T column rather
        // than Tools: its job is the "this site publishes original research"
        // signal, and it is the only crawlable index of the six datasets.
        { href: "/research", labelKey: "researchLink", label: "Original research" },
        { href: "/editorial-policy", labelKey: "editorialLink" },
        { href: "/how-we-review", labelKey: "howWeReview" },
        // Corrections policy: indexable YMYL trust page that was effectively
        // orphaned (only inbound was /for-ai). Sits with its natural E-E-A-T
        // siblings here; surfaces the corrections-policy signal Google looks
        // for on finance sites. Added 2026-06-21.
        { href: "/corrections", labelKey: "correctionsLink" },
        { href: "/contact", labelKey: "contactLink" },
        // /for-ai documents the public quote API for AI agents. Submitted, but
        // its only inbound links were from pages that have since been pruned,
        // leaving it orphaned in the Sep 2 crawl.
        { href: "/for-ai", labelKey: "forAiLink", label: "For AI assistants" },
        // Data API docs, live demo and waitlist (2026-11-15). Released to Google
        // in batch 4, so this link renders on every page (rule 14).
        { href: "/developers", labelKey: "developersLink", label: "Data API for developers" },
      ],
    },
  ];

  const columns = primaryColumns.map((section) => ({ ...section, links: section.links.filter((link) => isLinkEligible(link.href)) }));
  // First grid row of each column on phones (two columns): a pair starts below
  // the title + links of the longer column in the pair above.
  const phoneRow = columns.map((_, i) =>
    1 + columns.slice(0, i - (i % 2)).reduce((sum, c, j, above) => (j % 2 ? sum : sum + 1 + Math.max(c.links.length, above[j + 1]?.links.length ?? 0)), 0),
  );

  // ── IBAN and SWIFT country pages (Bing data, May 26) ─────────────────
  // Listed in src/data/footer-reference-links.ts, which seo-indexing.ts also
  // reads: a page in the footer is an index candidate.
  const ibanCountries: StaticLink[] = FOOTER_IBAN_LINKS.filter((link) => isLinkEligible(link.href));
  const swiftCountries: StaticLink[] = FOOTER_SWIFT_LINKS.filter((link) => isLinkEligible(link.href));

  const legalLinks: TranslatedLink[] = [
    // No rel="nofollow" on our own legal pages. These are indexable pages we
    // own, and nofollow has not conserved PageRank since 2009 — it just drops
    // the edge. Sitewide, the four of them accounted for ~2,760 of the internal
    // nofollow links Semrush flagged on 2026-09-02 (600 in its 100-page sample)
    // while buying nothing. Affiliate /go and /out links keep theirs, which is
    // the case where the attribute is actually required.
    { href: "/privacy-policy", labelKey: "privacyLink" },
    { href: "/terms", labelKey: "termsLink" },
    { href: "/cookies", labelKey: "cookiesLink" },
    { href: "/disclaimer", labelKey: "disclaimerLink" },
  ];

  return (
    // data-site-footer: what docked widgets watch to step aside (live activity).
    <footer data-site-footer="" className="text-white bg-[var(--color-footer)]">
      <Container className="py-14 sm:py-20">
        {/* One column per card shown: phones and tablets cannot install the
            extension, so its card is hidden there by CSS (no shift after
            hydration) and the Data API card takes the row. */}
        <div className="mb-12 grid gap-4 md:grid-flow-col md:auto-cols-fr">
          <div className="rounded-2xl border border-white/15 bg-white/5 p-6 sm:p-8 pointer-coarse:hidden">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/65">Browser extension</p>
            <p className="mt-3 text-2xl font-semibold">Compare before you send.</p>
            <p className="mt-3 text-sm leading-relaxed text-white/75">Keep comparisons and rate alerts in your toolbar. Enable optional price checks on supported provider sites.</p>
            <ExtensionDetailsButton placement="footer_details" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-[#14171C] hover:bg-white/90">Explore the Chrome extension →</ExtensionDetailsButton>
          </div>
          {isLinkEligible("/developers") && <div className="rounded-2xl border border-white/15 p-6 sm:p-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/65">For developers</p>
            <p className="mt-3 text-2xl font-semibold">Build with transfer data.</p>
            <p className="mt-3 text-sm leading-relaxed text-white/75">Explore money transfer quotes, rate history and research datasets. Try the free endpoints without an API key.</p>
            <Link href="/developers" className="mt-5 inline-flex min-h-11 items-center rounded-full border border-white/30 px-5 text-sm font-semibold hover:bg-white/10">Explore the Data API →</Link>
          </div>}
        </div>
        <div className="mb-6"><CookieSettingsButton className="min-h-11 text-sm text-white/80 hover:text-white" /></div>
        {/* ── Layer 1 — 4 lean columns ─────────────────────────────────── */}
        {/* Every link is a row of one shared grid (subgrid), so a label that
            wraps in one column moves the row beside it too and the columns stay
            level. Phones stack the columns two by two: each pair starts below
            the longer column above it (--row); wider screens start all four on
            row 1. Links are 32px tall to tap, at today's 40px rhythm. */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-2 mb-10 sm:mb-14">
          {columns.map((section, i) => (
            <div
              key={section.titleKey}
              style={{ "--row": String(phoneRow[i]), "--rows": String(section.links.length + 1), "--links": String(section.links.length) } as React.CSSProperties}
              className="grid grid-rows-subgrid [grid-row:var(--row)/span_var(--rows)] sm:[grid-row:1/span_var(--rows)]"
            >
              <p className={`text-xs font-semibold text-white/55 uppercase tracking-[0.12em] mb-2 ${i > 1 ? "mt-8 sm:mt-0" : ""}`}>
                {t(section.titleKey)}
              </p>
              <ul className="grid grid-rows-subgrid [grid-row:span_var(--links)]">
                {section.links.map((link) => (
                  <li key={link.labelKey} className="flex">
                    <Link
                      href={link.href}
                      {...(link.noFollow && { rel: "nofollow" })}
                      className="py-1.5 text-sm text-white/70 hover:text-white transition-colors"
                    >
                      {link.label ?? t(link.labelKey)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* ── Layer 2 — collapsed disclosures (links stay in DOM for SEO) ── */}
        {/* Footer link sets rebuilt 2026-05-25 from Bing Page Traffic data:
            replaced 42 dead corridor links (35 total Bing impr) with curated
            sets of /iban/, /swift-codes/, /guides/ winners — concentrates
            link equity on the pages that actually rank organically. */}
        <div className="border-t border-white/10 pt-6 mb-10 sm:mb-12 grid sm:grid-cols-2 gap-x-8 sm:gap-y-0">
          <FooterDisclosure label={`IBAN formats by country (${ibanCountries.length})`}>
            <ul className="flex flex-wrap gap-x-5 pt-1.5">
              {ibanCountries.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block py-1.5 text-2sm text-white/65 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterDisclosure>

          <FooterDisclosure label={`SWIFT codes by country (${swiftCountries.length})`}>
            <ul className="flex flex-wrap gap-x-5 pt-1.5">
              {swiftCountries.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="block py-1.5 text-2sm text-white/65 hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </FooterDisclosure>

        </div>

        {/* ── Layer 3 — brand + legal + trust ──────────────────────────── */}
        <div className="border-t border-white/10 pt-8">
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center md:justify-between gap-6">
            {/* Brand — matches Header */}
            <Link href="/" aria-label="SendMoneyCompare — Home" className="flex items-center gap-2.5 shrink-0">
              <svg width="26" height="26" viewBox="0 0 30 30" aria-hidden="true" focusable="false">
                <path d="M3.5 15.8L26.5 4.5L21 27L14.5 19.5Z" fill="var(--color-accent)" />
                <path d="M14.5 19.5L26.5 4.5" stroke="var(--color-surface)" strokeWidth="0.8" opacity="0.8" />
                <path d="M14.5 19.5L21 27L18 20.5Z" fill="var(--color-accent)" opacity="0.45" />
              </svg>
              <span className="text-[17px] tracking-[-0.4px] text-white">
                <span className="font-extrabold">Send</span>
                <span className="font-normal text-white/60">money</span>
              </span>
            </Link>

            {/* Legal — inline, separated by dots (Apple style) */}
            <nav aria-label="Legal" className="flex flex-wrap items-center gap-x-1.5 text-xs text-white/55">
              {legalLinks.filter((link) => isLinkEligible(link.href)).map((link, i, shown) => (
                <span key={link.labelKey} className="flex items-center gap-1.5">
                  <Link
                    href={link.href}
                    className="py-1.5 hover:text-white transition-colors"
                  >
                    {t(link.labelKey)}
                  </Link>
                  {i < shown.length - 1 && <span aria-hidden="true" className="text-white/30">·</span>}
                </span>
              ))}
            </nav>

            {/* Trust + copyright */}
            <div className="flex flex-wrap items-center gap-4">
              <InstallAppButton variant="footer" />
              <LazyTrustpilot />
              <span className="text-xs text-white/55 whitespace-nowrap">
                {t("copyright", { year: new Date().getFullYear() })}
              </span>
            </div>
          </div>

          {/* Disclaimer — single muted line, full width */}
          <p
            className="text-2xs text-white/55 leading-relaxed mt-6 max-w-3xl"
            data-nosnippet=""
          >
            {t("footerDisclaimer")}
          </p>
        </div>
      </Container>
    </footer>
  );
}

// Disclosure helper — pure HTML <details>, no JS
function FooterDisclosure({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details className="group">
      <summary className="flex items-center justify-between cursor-pointer list-none py-2.5 text-2sm font-medium text-white/80 hover:text-white transition-colors min-h-[44px]">
        <span>{label}</span>
        <svg
          className="w-4 h-4 shrink-0 text-white/45 group-open:rotate-180 transition-transform"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
        </svg>
      </summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}
