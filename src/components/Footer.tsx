import ExtensionDetailsButton from "@/components/ExtensionDetailsButton";
import CookieSettingsButton from "@/components/CookieSettingsButton";
import Link from "next/link";
import Container from "@/components/Container";
import { isLinkEligible } from "@/lib/link-eligibility";
import { useTranslations } from "next-intl";
import LazyTrustpilot from "@/components/LazyTrustpilot";
import InstallAppButton from "@/components/pwa/InstallAppButton";
import { FOOTER_IBAN_LINKS, FOOTER_SWIFT_LINKS } from "@/data/footer-reference-links";
import { SOCIAL_PROFILES, type SocialNetwork } from "@/lib/social-links";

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
            <p className="mt-3 text-sm leading-relaxed text-white/75">Explore money transfer quotes, rate history and research datasets. Free with an API key sent to your inbox.</p>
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
            <div className="flex items-center gap-5 shrink-0">
              <Link href="/" aria-label="SendMoneyCompare — Home" className="flex items-center gap-2.5">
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

              {/* Social profiles — icon links to our owned accounts. rel="me"
                  asserts site↔profile identity (the crawlable twin of the
                  Organization sameAs), reinforcing the brand entity for search
                  and AI answer engines. Icons carry aria-labels, so no visible
                  text. URLs live in src/lib/social-links.ts. */}
              <nav aria-label="SendMoneyCompare on social media" className="flex items-center gap-0.5">
                {SOCIAL_PROFILES.map((s) => (
                  <a
                    key={s.network}
                    href={s.href}
                    target="_blank"
                    rel="me noopener noreferrer"
                    aria-label={s.label}
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full text-white/55 hover:text-white hover:bg-white/10 transition-colors"
                  >
                    <SocialIcon network={s.network} />
                  </a>
                ))}
              </nav>
            </div>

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
              {/* FoundrList listing badge (owner, 2026-12-18). The image is
                  their SVG endpoint, allowed in the CSP's img-src (middleware). */}
              <a
                href="https://foundrlist.com/product/sendmoneycompare?utm_source=badge&utm_medium=embed"
                target="_blank"
                rel="noopener"
                className="inline-flex"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://foundrlist.com/api/badge/sendmoneycompare"
                  alt="Featured on FoundrList"
                  width={150}
                  height={48}
                  loading="lazy"
                  decoding="async"
                />
              </a>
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

// Brand-mark icons for the footer social row. 20px, currentColor so they
// inherit the link's hover state; aria-hidden because the <a> carries the label.
function SocialIcon({ network }: { network: SocialNetwork }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "currentColor", "aria-hidden": true, focusable: false as const };
  switch (network) {
    case "facebook":
      return (
        <svg {...common}>
          <path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M18.9 1.15h3.68l-8.04 9.19L24 22.85h-7.41l-5.8-7.58-6.64 7.58H.46l8.6-9.83L0 1.15h7.59l5.24 6.93 6.07-6.93Zm-1.29 19.5h2.04L6.48 3.24H4.3L17.61 20.65Z" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29ZM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.8 0 0 .78 0 1.74v20.52C0 23.22.8 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.74V1.74C24 .78 23.2 0 22.22 0Z" />
        </svg>
      );
    case "instagram":
      return (
        <svg {...common}>
          <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.71 3.71 0 0 1-1.38-.9 3.71 3.71 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16ZM12 0C8.74 0 8.33.01 7.05.07c-1.28.06-2.15.26-2.91.56-.79.31-1.46.72-2.13 1.38A5.88 5.88 0 0 0 .63 4.14c-.3.76-.5 1.63-.56 2.91C.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.28.26 2.15.56 2.91.31.79.72 1.46 1.38 2.13.67.66 1.34 1.07 2.13 1.38.76.3 1.63.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.28-.06 2.15-.26 2.91-.56a5.88 5.88 0 0 0 2.13-1.38 5.88 5.88 0 0 0 1.38-2.13c.3-.76.5-1.63.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.28-.26-2.15-.56-2.91a5.88 5.88 0 0 0-1.38-2.13A5.88 5.88 0 0 0 19.86.63c-.76-.3-1.63-.5-2.91-.56C15.67.01 15.26 0 12 0Zm0 5.84A6.16 6.16 0 1 0 18.16 12 6.16 6.16 0 0 0 12 5.84ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.41-10.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z" />
        </svg>
      );
  }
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
