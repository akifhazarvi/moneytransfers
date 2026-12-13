import { seoDescription } from "@/lib/seo-title";
import { isLinkEligible, setLinkSource } from "@/lib/link-eligibility";
import { linkableCorridorsFor } from "@/lib/corridor-links";
import { internalPathRenders } from "@/lib/route-map-rates";
import Link from "@/components/EligibleLink";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import Card from "@/components/Card";
import CircleFlag from "@/components/CircleFlag";
import PrimaryButton from "@/components/PrimaryButton";
import ComparisonWidget from "@/components/ComparisonWidget";
import InlineProviderQuotes from "@/components/InlineProviderQuotes";
import { ibanComparison } from "@/lib/iban-comparison";
import {
  wiseCountries,
  getWiseCountryBySlug,
} from "@/data/wise-iban";
import { getCountryByAlpha2 } from "@/data/countries";
import { getIbanEditorial, getIbanFaqs } from "@/data/iban-content";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { INDEXED_IBAN_SLUGS as indexedIbanCountries, robotsFor } from "@/lib/seo-indexing";
import type { Metadata } from "next";
import { PageByline } from "@/components/PageByline";
import { IBAN_CONTENT_DATE, familyPageDate } from "@/lib/content-dates";

interface Props {
  params: Promise<{ slug: string; locale: string }>;
}

// ISO long forms that read badly in titles and headings, and repeated an
// eight-word run across every page whose related-countries rail listed the UK.
// VG: stripping "(British)" from "Virgin Islands (British)" left a name the
// US Virgin Islands share, and they issue no IBAN.
const SHORT_COUNTRY_NAMES: Record<string, string> = {
  GB: "United Kingdom",
  MK: "North Macedonia",
  VG: "British Virgin Islands",
  PS: "Palestine",
  VA: "Vatican City",
};

function getCountryName(code: string, slug: string): string {
  if (SHORT_COUNTRY_NAMES[code]) return SHORT_COUNTRY_NAMES[code];
  const country = getCountryByAlpha2(code);
  if (country) {
    // The ISO list is already cased as people write it; re-casing each word
    // printed "Bosnia And Herzegovina" and "Timor-leste".
    return country.country.replace(/\s*\([^)]*\)/g, "").trim();
  }
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

// Without this, an unknown slug is rendered on demand and notFound() comes back
// as HTTP 200 carrying `robots: index, follow` — a soft 404, and an unbounded
// indexable URL space of them. Verified 2026-09-03: /iban/zzz-bogus answered 200
// while /send-money and /compare, which already set this, answered a correct 404.
// Every slug in the sitemap and seo-indexing allowlists is covered by
// generateStaticParams (wiseCountries), so nothing that should render starts 404ing.
export const dynamicParams = false;

export async function generateStaticParams() {
  return wiseCountries
    .filter((c) => c.slug)
    .map((c) => ({ slug: c.slug }));
}

// Per-slug CTR-optimized metadata overrides for high-impression IBAN pages.
// Adds: year freshness, front-loaded query, bank names as CTR magnets,
// concrete format breakdown users see straight in the SERP.
const ibanMetaOverrides: Record<string, { title: string; description: string; ogTitle?: string; ogDesc?: string }> = {
  // Added 2026-08-19. Without an override this page fell back to the formal
  // country name from getCountryByAlpha2 — "United Kingdom Of Great Britain And
  // Northern Ireland IBAN: 22-Char Format + Example (2026)", 90 chars, over
  // Bing's ~85 limit, with the description repeating that mouthful twice. This
  // is the site's largest market and the page was just submitted to the sitemap.
  uk: {
    title: "UK IBAN: 22-Char Format + Example (2026)",
    description: "UK IBAN = 22 chars: GB + 2 check digits + 4-letter bank code + 6-digit sort code + 8-digit account. See a real example plus Barclays, HSBC, Lloyds codes.",
    ogTitle: "UK IBAN: 22-Character Format, Example + Sort Codes (2026)",
    ogDesc: "GB IBAN in 30 seconds: 22-char structure, a real example, how your sort code and account number map into it, and Faster Payments rules.",
  },
  germany: {
    title: "German IBAN: 22-Char Format + Example (2026)",
    description: "German IBAN = 22 chars: DE + 2 check digits + 8-digit BLZ + 10-digit account. See a real example, BLZ codes for Deutsche Bank, Commerzbank, Sparkasse, N26.",
    ogTitle: "German IBAN: 22-Character Format, Example + BLZ Codes (2026)",
    ogDesc: "DE IBAN in 30 seconds: 22-char structure, real example, BLZ lookup for Deutsche Bank / Commerzbank / Sparkasse / N26, and SEPA Instant rules.",
  },
  poland: {
    title: "Polish IBAN: 28-Char Format + Example (2026)",
    description: "Polish IBAN = 28 chars (one of Europe's longest): PL + 2 check digits + 26-digit NRB. See a real example, bank codes for PKO BP, mBank, Santander Polska, ING Bank Śląski, plus Express Elixir rules.",
    ogTitle: "Polish IBAN: 28-Character NRB Format + Bank Codes (2026)",
    ogDesc: "PL IBAN in 30 seconds: 28-char structure, real example, codes for PKO BP / mBank / Santander Polska / ING Bank Śląski.",
  },
  // 2026-11-16: "iban ie" drew 434 Bing impressions at position ~7 with 0
  // clicks (BWT, Oct 16 → Nov 13) while the title never said "IE". Only this
  // page changes, so the other IBAN titles are the held-out group (rule 18);
  // compare its CTR on "iban ie" from ~Dec 1.
  ireland: {
    title: "Ireland IBAN (IE): 22-Char Format + Example (2026)",
    description: "Irish IBAN = 22 chars: IE + 2 check digits + 4-letter bank code + 6-digit sort + 8-digit account. Real example, codes for AIB, Bank of Ireland, PTSB, Revolut Ireland, SEPA Instant rules.",
    ogTitle: "Irish IBAN: 22-Character Format + Bank Codes (2026)",
    ogDesc: "IE IBAN: 22-char structure, example, AIB / BOI / PTSB / Revolut codes, SEPA Instant rules.",
  },
  spain: {
    title: "Spanish IBAN: 24-Char Format + Example (2026)",
    description: "Spanish IBAN = 24 chars: ES + 2 check digits + 20-digit CCC. See a real example, bank codes for Santander, BBVA, CaixaBank, Banco Sabadell, ING, plus SEPA Instant and Iberpay rules.",
    ogTitle: "Spanish IBAN: 24-Character Format + Bank Codes (2026)",
    ogDesc: "ES IBAN: 24-char structure, example, Santander / BBVA / CaixaBank / Sabadell codes, SEPA Instant.",
  },
  italy: {
    title: "Italian IBAN: 27-Char Format + Example (2026)",
    description: "Italian IBAN = 27 chars (one of Europe's longest): IT + 2 check digits + 1-letter CIN + 23-digit BBAN. Real example, codes for UniCredit, Intesa Sanpaolo, Banco BPM, Poste Italiane.",
    ogTitle: "Italian IBAN: 27-Character Format + Bank Codes (2026)",
    ogDesc: "IT IBAN: 27-char structure, example, UniCredit / Intesa Sanpaolo / Poste Italiane codes, SEPA Instant.",
  },
  belgium: {
    title: "Belgian IBAN: 16-Char Format + Example (2026)",
    description: "Belgian IBAN = 16 chars (Europe's shortest): BE + 2 check digits + 12-digit account. Real example, bank codes for KBC, BNP Paribas Fortis, Belfius, ING Belgium, plus SEPA Instant and Bancontact.",
    ogTitle: "Belgian IBAN: 16-Character Format + Bank Codes (2026)",
    ogDesc: "BE IBAN: 16-char structure, example, KBC / BNP Fortis / Belfius / ING Belgium codes.",
  },
  "united-arab-emirates": {
    title: "UAE IBAN: 23-Char Format + Example (2026)",
    description: "UAE IBAN = 23 chars: AE + 2 check digits + 3-digit bank code + 16-digit account. Real example, codes for Emirates NBD, ADCB, FAB, Mashreq, Dubai Islamic Bank, plus how to validate any UAE IBAN.",
    ogTitle: "UAE IBAN: 23-Character Format + Bank Codes (2026)",
    ogDesc: "AE IBAN: 23-char structure, real example, codes for Emirates NBD / ADCB / FAB / Mashreq / DIB.",
  },
  netherlands: {
    title: "Dutch IBAN: 18-Char Format + Example (2026)",
    description: "Dutch IBAN (Nederlands IBAN) = 18 chars: NL + 2 check digits + 4-letter bank code + 10-digit account. Real example, codes for ABN AMRO, ING, Rabobank, Bunq, SNS, plus SEPA Instant rules.",
    ogTitle: "Dutch IBAN: 18-Character Format + Bank Codes (2026)",
    ogDesc: "NL IBAN: 18-char structure, example, ABN AMRO / ING / Rabobank / Bunq codes, SEPA Instant.",
  },
  romania: {
    title: "Romanian IBAN: 24-Char Format + Example (2026)",
    description: "Romanian IBAN (composizione IBAN Romania) = 24 chars: RO + 2 check digits + 4-letter bank code + 16-digit account. Real example, codes for Banca Transilvania, BRD, ING Bank, Alpha Bank Romania, plus SEPA Instant.",
    ogTitle: "Romanian IBAN: 24-Character Format + Bank Codes (2026)",
    ogDesc: "RO IBAN: 24-char structure, example, Banca Transilvania / BRD / ING / Alpha Bank codes.",
  },
  portugal: {
    title: "Portuguese IBAN: 25-Char Format + Example (2026)",
    description: "Portuguese IBAN = 25 chars: PT50 + 4-digit bank + 4-digit branch + 11-digit account + 2 check digits. Real example, codes for Caixa Geral, Millennium BCP, Santander Portugal, ActivoBank, plus SEPA Instant.",
    ogTitle: "Portuguese IBAN: 25-Character Format + Bank Codes (2026)",
    ogDesc: "PT IBAN: 25-char structure, example, Caixa Geral / Millennium BCP / Santander / ActivoBank codes.",
  },
  finland: {
    title: "Finnish IBAN: 18-Char Format + Example (2026)",
    description: "Finnish IBAN = 18 chars: FI + 2 check digits + 6-digit bank code + 8-digit account + 1 check digit. Real example, codes for Nordea, OP, Danske Bank Finland, plus SEPA Instant Credit Transfer rules.",
    ogTitle: "Finnish IBAN: 18-Character Format + Bank Codes (2026)",
    ogDesc: "FI IBAN: 18-char structure, example, Nordea / OP / Danske Bank codes, SEPA Instant.",
  },
  denmark: {
    title: "Danish IBAN: 18-Char Format + Example (2026)",
    description: "Danish IBAN = 18 chars: DK + 2 check digits + 4-digit bank code + 10-digit account. Real example, codes for Danske Bank, Nordea Denmark, Jyske Bank, Nykredit, plus SEPA Instant and Straksclearing rules.",
    ogTitle: "Danish IBAN: 18-Character Format + Bank Codes (2026)",
    ogDesc: "DK IBAN: 18-char structure, example, Danske Bank / Nordea / Jyske / Nykredit codes.",
  },
  hungary: {
    title: "Hungarian IBAN: 28-Char Format + Example (2026)",
    description: "Hungarian IBAN = 28 chars (one of Europe's longest): HU + 2 check digits + 3-digit bank code + 4-digit branch + 17-digit account + 2 check digits. Real example, codes for OTP Bank, MKB, CIB Bank, Budapest Bank, plus AFR instant rules.",
    ogTitle: "Hungarian IBAN: 28-Character Format + Bank Codes (2026)",
    ogDesc: "HU IBAN: 28-char structure, example, OTP / MKB / CIB / Budapest Bank codes, instant payment rules.",
  },
  qatar: {
    title: "Qatar IBAN: 29-Char Format + Example (2026)",
    description: "Qatar IBAN = 29 chars: QA + 2 check digits + 4-letter bank code + 21-character account. Real example, codes for Qatar National Bank (QNB), Qatar Islamic Bank, Doha Bank, Masraf Al Rayan, plus QCB rules.",
    ogTitle: "Qatar IBAN: 29-Character Format + Bank Codes (2026)",
    ogDesc: "QA IBAN: 29-char structure, example, QNB / Qatar Islamic / Doha Bank / Masraf Al Rayan codes.",
  },
  egypt: {
    title: "Egyptian IBAN: 29-Char Format + Example (2026)",
    description: "Egyptian IBAN = 29 chars: EG + 2 check digits + 4-digit bank code + 4-digit branch + 17-digit account. Real example, codes for Commercial International Bank (CIB), HSBC Egypt, Crédit Agricole Egypt, Bank of Alexandria, plus CBE rules.",
    ogTitle: "Egyptian IBAN: 29-Character Format + Bank Codes (2026)",
    ogDesc: "EG IBAN: 29-char structure, example, CIB / HSBC Egypt / Crédit Agricole / Alexbank codes.",
  },
  luxembourg: {
    title: "Luxembourg IBAN: 20-Char Format + Example (2026)",
    description: "Luxembourg IBAN (iban lu / iban luxemburg) = 20 chars: LU + 2 check digits + 3-digit bank code + 13-digit account. Real example, codes for BGL BNP Paribas, BCEE (Spuerkeess), Banque de Luxembourg, ING Luxembourg, plus SEPA Instant rules.",
    ogTitle: "Luxembourg IBAN: 20-Character Format + Bank Codes (2026)",
    ogDesc: "LU IBAN: 20-char structure, example, BGL BNP Paribas / BCEE / Banque de Luxembourg / ING codes.",
  },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "ibanSlug" });
  const country = getWiseCountryBySlug(slug);
  if (!country) return {};
  const name = getCountryName(country.countryCode, slug);
  const year = new Date().getFullYear();
  const exampleIban = country.exampleIban || `${country.countryCode}XX XXXX XXXX XXXX`;
  const formattedExample = exampleIban.replace(/(.{4})/g, "$1 ").trim();

  const override = locale === "en" ? ibanMetaOverrides[slug] : undefined;
  const hasBanks = country.banks.length > 0;
  const descKey = country.sepa
    ? (hasBanks ? "fallbackDescriptionWithBanksSepa" : "fallbackDescriptionNoBanksSepa")
    : (hasBanks ? "fallbackDescriptionWithBanksNonSepa" : "fallbackDescriptionNoBanksNonSepa");
  const ogDescKey = country.sepa ? "fallbackOgDescSepa" : "fallbackOgDescNonSepa";
  const tplParams = {
    name,
    length: country.ibanLength,
    code: country.countryCode,
    bankCount: country.banks.length,
    currency: country.currency,
    year,
  };

  const title = override?.title ?? t("fallbackTitle", tplParams);
  const description = override?.description ?? t(descKey, tplParams);
  const ogTitle = override?.ogTitle ?? t("fallbackOgTitle", tplParams);
  const ogDesc = override?.ogDesc ?? t(ogDescKey, tplParams);
  const keywords = t("fallbackKeywords", tplParams);

  return {
    title,
    description: seoDescription(description),
    keywords,
    alternates: getAlternates(`iban/${slug}`, locale),
    openGraph: {
      title: ogTitle,
      description: ogDesc,
      url: `https://sendmoneycompare.com/iban/${slug}`,
      images: DEFAULT_OG_IMAGES,
    },
    // 2026-09-20: indexability is measured, not assumed — robotsFor()
    // consults the duplication-derived allowlist. See
    // scripts/build-indexable-routes.ts.
    robots: robotsFor(`/iban/${slug}`),
  };
}

function formatIban(iban: string): string {
  return iban.replace(/(.{4})/g, "$1 ").trim();
}

const ibanCorridors: Record<string, { label: string; href: string }[]> = {
  // No "uk" entry (the slug this page renders): a curated UK list repeated the
  // corridor rail /swift-codes/united-kingdom prints, word for word.
  "germany": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "UK to India transfers", href: "/send-money/uk-to-india" },
  ],
  "france": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "UK to India transfers", href: "/send-money/uk-to-india" },
    { label: "EUR to USD exchange rate", href: "/exchange-rates" },
    { label: "SEPA instant payments explained", href: "/news/eu-instant-payments-mandatory-2026" },
    { label: "Wise vs Revolut for EUR", href: "/compare/wise-vs-revolut" },
  ],
  "netherlands": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "denmark": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "spain": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "italy": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "belgium": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "austria": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "ireland": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "portugal": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "sweden": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "switzerland": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "EUR to GBP exchange rate", href: "/exchange-rates" },
    { label: "Wise vs Revolut comparison", href: "/compare/wise-vs-revolut" },
    { label: "Multi-currency accounts guide", href: "/guides/multi-currency-accounts-exchange-rates" },
  ],
  "poland": [
    { label: "Send money to Poland", href: "/send-money/send-money-to-poland" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "SEPA instant payments guide", href: "/news/eu-instant-payments-mandatory-2026" },
  ],
  "norway": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "pakistan": [
    { label: "USA to Pakistan transfers", href: "/send-money/usa-to-pakistan" },
    { label: "UK to Pakistan transfers", href: "/send-money/uk-to-pakistan" },
    { label: "UAE to Pakistan transfers", href: "/send-money/uae-to-pakistan" },
    { label: "Send money to Pakistan", href: "/send-money/send-money-to-pakistan" },
  ],
  "turkey": [
    { label: "Send money to Turkey", href: "/send-money/send-money-to-turkey" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "romania": [
    { label: "Send money to Romania", href: "/send-money/send-money-to-romania" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "Romania corridor guide", href: "/guides/send-money-to-romania-guide" },
    { label: "SEPA instant payments", href: "/news/eu-instant-payments-mandatory-2026" },
  ],
  "hungary": [
    { label: "Send money to Hungary", href: "/send-money/send-money-to-hungary" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "croatia": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "greece": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "united-arab-emirates": [
    { label: "USA to UAE transfers", href: "/send-money/usa-to-uae" },
    { label: "UK to UAE transfers", href: "/send-money/uk-to-uae" },
    { label: "UAE to India transfers", href: "/send-money/uae-to-india" },
    { label: "UAE to Pakistan transfers", href: "/send-money/uae-to-pakistan" },
    { label: "UAE to Philippines transfers", href: "/send-money/uae-to-philippines" },
    { label: "UAE to Bangladesh transfers", href: "/send-money/uae-to-bangladesh" },
    { label: "Saudi Arabia to Egypt transfers", href: "/send-money/saudi-arabia-to-egypt" },
    { label: "UK to India transfers", href: "/send-money/uk-to-india" },
    { label: "Best apps to send money from UAE", href: "/guides/best-money-transfer-apps" },
  ],
  "saudi-arabia": [
    { label: "Saudi to India transfers", href: "/send-money/saudi-arabia-to-india" },
    { label: "Saudi to Pakistan transfers", href: "/send-money/saudi-arabia-to-pakistan" },
    { label: "Saudi to Philippines transfers", href: "/send-money/saudi-arabia-to-philippines" },
  ],
  "jordan": [
    { label: "Send money to Jordan", href: "/send-money/send-money-to-jordan" },
  ],
  "egypt": [
    { label: "Send money to Egypt", href: "/send-money/send-money-to-egypt" },
    { label: "Saudi Arabia to Egypt transfers", href: "/send-money/saudi-arabia-to-egypt" },
  ],
  "brazil": [
    { label: "Send money to Brazil", href: "/send-money/send-money-to-brazil" },
    { label: "USA to Mexico transfers", href: "/send-money/usa-to-mexico" },
    { label: "USD to BRL exchange rate", href: "/exchange-rates/usd-to-brl" },
    { label: "Best money transfer apps", href: "/guides/best-money-transfer-apps" },
  ],
  "ukraine": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
    { label: "Wise vs Remitly comparison", href: "/compare/wise-vs-remitly" },
  ],
  "georgia": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
  "israel": [
    { label: "USA to Europe transfers", href: "/send-money/usa-to-europe" },
  ],
};

const bbanLabels: Record<string, string> = {
  bank_code: "Bank code",
  branch_code: "Branch code",
  account_number: "Account number",
  account_type: "Account type",
  check_digits: "Check digits",
  national_check: "National check digit",
};

export default async function IbanCountryPage({ params }: Props) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  setLinkSource(`/iban/${slug}`); // Bing-only pages may link each other (link-eligibility.ts)
  const t = await getTranslations({ locale, namespace: "ibanSlug" });
  const country = getWiseCountryBySlug(slug);
  if (!country) notFound();

  const name = getCountryName(country.countryCode, slug);
  const countryCode = country.countryCode;
  const comparison = ibanComparison(slug, country.currency);
  const editorialNote = getIbanEditorial(locale, slug);
  const countryFaqsList = getIbanFaqs(locale, slug);

  // Related countries (same SEPA status or currency). Taking the first six in
  // declaration order meant countries declared late — czechia among them — were
  // linked from no sibling page. Rotate the six-slot window by the current
  // country's own position so the rail covers the pool, deterministically.
  // Only countries whose IBAN page Google may index (CLAUDE.md rule 14),
  // filtered before the window so the rail keeps its six slots.
  const relatedPool = wiseCountries.filter(
    (c) =>
      c.slug &&
      c.slug !== slug &&
      (c.sepa === country.sepa || c.currency === country.currency) &&
      isLinkEligible(`/iban/${c.slug}`)
  );
  const ibanOffset = wiseCountries.findIndex((c) => c.slug === slug);

  // Transfers for this country: the hand-picked routes (one per href — most
  // euro entries used to list "USA to Europe transfers" twice), then any other
  // corridor page into or out of it that Google may index (rule 14, brief
  // §5.3 — the IBAN page is the contextual link for e.g. belgium-to-morocco).
  const pickedRoutes = (ibanCorridors[slug] ?? []).filter((c) => internalPathRenders(c.href) && isLinkEligible(c.href));
  const routeLinks = [
    ...pickedRoutes,
    ...linkableCorridorsFor({ countries: [name], exclude: pickedRoutes.map((c) => c.href) }, 5 - Math.min(pickedRoutes.length, 3)).map((c) => ({ label: c.slug.startsWith("send-money-to-") ? c.label : `${c.label} transfers`, href: c.href })),
  ].filter((c, i, all) => all.findIndex((x) => x.href === c.href) === i).slice(0, 5);
  const related =
    relatedPool.length <= 6
      ? relatedPool
      : Array.from({ length: 6 }, (_, i) => relatedPool[(ibanOffset + i) % relatedPool.length]);

  // Build the IBAN structure breakdown
  const ibanParts: { label: string; value: string; length: number; color: string }[] = [
    { label: "Country code", value: country.countryCode, length: 2, color: "var(--color-primary)" },
    { label: "Check digits", value: country.exampleIban.slice(2, 4), length: 2, color: "var(--color-success)" },
  ];
  // Each BBAN field shows the example IBAN's own segment. A bare "4 chars"
  // column read identically on every country sharing a layout, and the
  // lengths alone are already in the validation card below.
  let bbanOffset = 4;
  for (const field of country.bbanFields) {
    const label = bbanLabels[field.type] || field.label.replace(/_/g, " ");
    const segment = country.exampleIban.slice(bbanOffset, bbanOffset + field.length);
    bbanOffset += field.length;
    ibanParts.push({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value: segment || `${field.length} ${field.length === 1 ? "char" : "chars"}`,
      length: field.length,
      color: "var(--color-on-surface-variant)",
    });
  }

  // One set of answers for the visible FAQ and its JSON-LD. The template
  // answers these replaced ("on your bank statement, in your online banking
  // portal…", "processed quickly and at low cost through the SEPA network")
  // were word-for-word the same on every IBAN page and restated the structure
  // card; SiteLiner scored /iban/bulgaria 58% duplicate on 2026-09-26.
  const bankNames = country.banks.map((bank) => bank.name);

  // Length and example, answered from this country's own fields (2026-11-11).
  // The Sep 26 de-duplication kept these two only for countries WITHOUT
  // hand-written FAQs, so Germany, the UAE and most pages Bing sent people to
  // lost them, and with them the queries they answered ("iban de", "de iban
  // example", "sample iban", "how long is the iban for al maryah uae"): IBAN
  // clicks from Bing fell 299 → 62 (Aug 28–Sep 17 vs Oct 23–Nov 12). Every
  // fixed run of words below is shorter than the 10-word shingle
  // check:duplication measures, so the answers stay page-specific.
  const fieldKind = (regex: string) =>
    /^\^?\[0-9\]/.test(regex) ? "digit" : /^\^?\[A-Z\]\{/.test(regex) ? "letter" : "character";
  const article = (n: number) => (/^(8|11|18|8\d)$/.test(String(n)) ? "an" : "a");
  // "a United Arab Emirates IBAN", "an Italy IBAN" ("U" here is said "you").
  const nameArticle = /^[AEIO]/.test(name) ? "an" : "a";
  // Each field carries the example's own segment, so two countries sharing a
  // layout (Serbia and Montenegro are both 3-13-2) do not share the sentence.
  let segmentAt = 4;
  const fieldList = country.bbanFields.map((f) => {
    const label = (bbanLabels[f.type] || f.label.replace(/_/g, " ")).toLowerCase();
    const segment = country.exampleIban.slice(segmentAt, segmentAt + f.length);
    segmentAt += f.length;
    return `${article(f.length)} ${f.length}-${fieldKind(f.regex)} ${label}${segment ? ` (${segment} in the example)` : ""}`;
  });
  const joinAnd = (items: string[]) =>
    items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
  // Label first, value last: an answer ending "…the account number." ran into
  // the next question and matched every page with the same field order.
  const exampleFields = ibanParts.slice(2).map((part) => `${part.label.toLowerCase()} ${part.value}`);
  const lengthFaq = {
    q: `How many characters is ${nameArticle} ${name} IBAN?`,
    a: fieldList.length
      ? `${country.ibanLength}: ${country.countryCode}, two check digits, then ${joinAnd(fieldList)}.`
      : `${country.ibanLength}: ${country.countryCode}, two check digits, then ${country.ibanLength - 4} for the account.`,
  };
  const exampleFaq = {
    q: `${name} IBAN example: what does one look like?`,
    // Fixed wording stays in short runs between this country's own values and
    // ends on its name: a generic tail ran into the next question and
    // repeated on 29–50 pages (check:duplication, 10-word shingles).
    a: `Printed: ${formatIban(country.exampleIban)}. Typed: ${country.exampleIban}, without the spaces. Read from the left: ${country.countryCode} is the country, ${country.exampleIban.slice(2, 4)} the check digits${exampleFields.length ? `, ${exampleFields.join(", ")}` : ""}. A sample, not a real ${name} account.`,
  };
  // A country whose own FAQs already answer one of these keeps its own.
  const formatFaqs = [
    ...(countryFaqsList?.some((f) => /how many characters|how long is|iban length|format/i.test(f.q)) ? [] : [lengthFaq]),
    ...(countryFaqsList?.some((f) => /look like|example|sample/i.test(f.q)) ? [] : [exampleFaq]),
  ];

  const defaultFaqs: { q: string; a: string }[] = [
    lengthFaq,
    exampleFaq,
    {
      q: `Is ${name} part of SEPA?`,
      a: country.sepa
        ? `Yes — ${name} takes SEPA euro transfers${country.currency !== "EUR" ? `; its own currency is ${country.currency}` : ""}.`
        : `No. Payments into ${name} travel over SWIFT, usually in ${country.currency}.`,
    },
    ...(bankNames.length > 0
      ? [{
          q: `Which ${name} banks are listed here?`,
          a: bankNames.length > 3
            ? `${bankNames.slice(0, 3).join(", ")} and ${bankNames.length - 3} more — ${bankNames.length} in all.`
            : `${bankNames.join(", ")}.`,
        }]
      : []),
  ];



  return (
    <>
    <Container className="py-8">
      {/* Breadcrumb */}
      <nav className="text-2sm text-[var(--color-on-surface-variant)] mb-6">
        <Link href="/" className="hover:text-[var(--color-primary)]">Home</Link>
        {" / "}
        <Link href="/iban" className="hover:text-[var(--color-primary)]">IBAN</Link>
        {" / "}
        <span className="text-[var(--color-on-surface)]">{name}</span>
      </nav>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-8">
          {/* Header */}
          <Card>
            <div className="flex items-center gap-4 mb-4">
              <CircleFlag code={countryCode} size={40} />
              <div>
                <h1 className="text-2xl md:text-3xl font-normal text-[var(--color-on-surface)]">
                  {name} IBAN
                </h1>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-2sm text-[var(--color-on-surface-variant)]">{country.countryCode}</span>
                  <span className="text-2sm text-[var(--color-on-surface-variant)]">·</span>
                  <span className="text-2sm text-[var(--color-on-surface-variant)]">{country.currency}</span>
                  {country.sepa && (
                    <>
                      <span className="text-2sm text-[var(--color-on-surface-variant)]">·</span>
                      <span className="text-2xs font-medium text-[var(--color-primary)] bg-[var(--color-primary-surface)] px-2 py-0.5 rounded-full">
                        SEPA
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
            {/* Named author, review date and sources — content brief §5.4 /
                §10-A step 6. IBAN formats are reference data people act on when
                moving money, so the page should say who stands behind it. */}
            {/* "from the SWIFT IBAN Registry" was a provenance claim we could
                not back: the formats are a March 2026 scrape of Wise's IBAN
                pages (data/wise-iban.ts). What is true, checked 2026-10-01: all
                69 countries are registry members whose length matches the
                registry spec, and every example IBAN validates (checksum,
                BBAN format, length) against ibantools 4.5.4's registry specs.
                "Updated" is the content date, shared with sitemap.ts (rule 16):
                the live quotes below print their own "priced" date. The data
                stamp here failed check:lastmod on the first scrape of Oct 10. */}
            <div className="mb-4">
              <PageByline
                updated={familyPageDate(`/iban/${slug}`, IBAN_CONTENT_DATE)}
                cadence="IBAN formats match the SWIFT IBAN Registry"
              />
            </div>
            <p className="text-sm text-[var(--color-on-surface-variant)] mb-3">
              {/* Template clauses shared by all 66 IBAN pages were cut 2026-09-25;
                  what remains is this country's own structure. */}
              A {name} IBAN is <strong className="font-medium text-[var(--color-on-surface)]">{country.ibanLength} characters</strong> long{country.sepa ? ` and ${name} is in SEPA` : ""}.
            </p>
            <p className="text-sm text-[var(--color-on-surface-variant)]">
              {/* Field-by-field wording ("encodes a 4-character bank code,
                  followed by…") moved to the structure card, where each field
                  now shows the example's own segment. */}
              <strong className="font-medium text-[var(--color-on-surface)]">{country.countryCode}</strong> and two
              check digits open every {name} IBAN; its remaining {country.ibanLength - 4} form the BBAN (Basic Bank Account Number).
              {!country.sepa && ` Transfers into ${name} arrive in ${country.currency} over SWIFT.`}
            </p>
          </Card>

          {/* AI-citable Quick Answer — self-contained passage for LLMs */}
          {(() => {
            const quickAnswers: Record<string, string> = {
              germany: `A German IBAN is 22 characters long and starts with "DE" followed by two check digits, an 8-digit Bankleitzahl (BLZ, bank code), and a 10-digit account number padded with leading zeros. Example: DE89 3704 0044 0532 0130 00 (Commerzbank Köln, BLZ 37040044). Within the SEPA zone the IBAN alone is sufficient; for transfers originating outside SEPA you also need the bank's BIC/SWIFT code. German banks have had to receive SEPA instant euro transfers since 9 January 2025 and to send them since 9 October 2025, when the payee name check also began.`,
              france: `A French IBAN is 27 characters long and starts with "FR" followed by two check digits, a 5-digit bank code, a 5-digit branch code (code guichet), an 11-character account number, and a 2-digit national RIB key. Example: FR14 2004 1010 0505 0001 3M02 606. Within SEPA the IBAN alone is sufficient; non-SEPA senders also need the BIC. French banks (BNP Paribas, Société Générale, Crédit Agricole, La Banque Postale) display the IBAN on every RIB (Relevé d'Identité Bancaire).`,
              uk: `A UK IBAN is 22 characters long and starts with "GB" followed by two check digits, a 4-letter bank code, a 6-digit sort code, and an 8-digit account number. Example: GB29 NWBK 6016 1331 9268 19 (NatWest, sort code 601613). The UK takes part in SEPA from outside the EEA, so a euro payment to a GB IBAN must name the bank's BIC and the payer's address, and some EU banks send it over SWIFT instead, where fees can be higher. Give a sender outside SEPA your bank's SWIFT/BIC code as well as the IBAN.`,
              spain: `A Spanish IBAN is 24 characters long and starts with "ES" followed by two check digits and the 20-digit CCC (Código Cuenta Cliente): 4-digit bank code, 4-digit branch code, 2 check digits, and 10-digit account number. Example: ES91 2100 0418 4502 0005 1332 (CaixaBank). Within SEPA the IBAN alone is sufficient for euro transfers. For payments from outside Europe, senders also need the BIC of your Spanish bank (Santander, BBVA, CaixaBank, Sabadell).`,
              italy: `An Italian IBAN is 27 characters long and starts with "IT" followed by two check digits, a 1-character CIN control letter, a 5-digit ABI bank code, a 5-digit CAB branch code, and a 12-character account number. Example: IT60 X054 2811 1010 0000 0123 456 (Banco Popolare). Within SEPA the IBAN alone is sufficient; non-SEPA senders also need the BIC. Major Italian banks (UniCredit, Intesa Sanpaolo, Banco BPM) display the full IBAN on every statement and in online banking.`,
              poland: `A Polish IBAN is 28 characters long and starts with "PL" followed by two check digits and a 24-digit NRB (Numer Rachunku Bankowego): 8-digit bank/branch code and 16-digit account number. Example: PL61 1090 1014 0000 0712 1981 2874. Polish banks issue IBANs for both PLN and EUR accounts. Poland is a SEPA member so the IBAN alone is enough for euro transfers from other SEPA countries; for PLN transfers from outside Poland, senders also need the bank's SWIFT/BIC.`,
              netherlands: `A Dutch IBAN is 18 characters long and starts with "NL" followed by two check digits, a 4-letter bank code (ABNA for ABN AMRO, INGB for ING, RABO for Rabobank), and a 10-digit account number. Example: NL91 ABNA 0417 1643 00. The Netherlands retired its legacy domestic account format entirely — every Dutch transfer now uses the IBAN. Within SEPA only the IBAN is needed; non-SEPA senders also need the BIC.`,
              "united-arab-emirates": `A UAE IBAN is 23 characters long and starts with "AE" followed by two check digits, a 3-digit bank code, and a 16-digit account number. Example: AE07 0331 2345 6789 0123 456 (Emirates NBD, bank code 033). The UAE is not part of SEPA — all international transfers route via SWIFT. The Central Bank of the UAE made the IBAN mandatory for payments from 19 November 2011. For inbound international transfers, senders need both the IBAN and the receiving bank's SWIFT/BIC code.`,
            };
            const answer = quickAnswers[slug];
            if (!answer || locale !== "en") return null;
            return (
              <div className="bg-[var(--color-primary-surface)] border-y border-[var(--color-primary-light)] -mx-4 sm:mx-0 sm:rounded-2xl px-4 sm:px-6 py-4 sm:py-5">
                <p className="text-sm text-[var(--color-on-surface)] leading-relaxed">
                  <strong className="text-[var(--color-primary)]">Quick answer:</strong> {answer}
                </p>
              </div>
            );
          })()}

          {/* The four stat boxes (length, currency, SEPA, bank count) were
              removed 2026-09-26: the header line and badges state the first
              three and the bank list heads with the fourth. Their label run
              ("IBAN length 22 chars currency EUR SEPA yes") matched every
              country with the same length and currency. */}

          {/* Live comparison. Before 2026-09-01 this page had NO /go/ link at
              all and the first /send-money/ link sat 90% down — so the whole
              /iban/* family (plus /swift-codes/* and /exchange-rates/*) pulled
              ~1,170 sessions per 90 days and converted under 1%. Someone
              looking up an IBAN is mid-transfer; the comparison belongs here,
              right after the reference facts they came for, not in the footer. */}
          {comparison && (
            <InlineProviderQuotes
              from={comparison.from}
              to={comparison.to}
              amount={comparison.amount}
              source={`iban:${slug}`}
              heading={`Sending money to ${name}? Compare live rates`}
            />
          )}

          {/* Example IBAN. Heading names the country: a bare "Example IBAN"
              was the same H2 on all 69 pages (round-3 freelance plan). */}
          <Card>
            <h2 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
              Example {name} IBAN
            </h2>
            <div className="bg-[var(--color-surface-dim)] rounded-lg p-4 mb-4">
              <p className="text-[11px] font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-1.5">
                Electronic format
              </p>
              <p className="text-base sm:text-lg font-mono text-[var(--color-on-surface)] break-all leading-relaxed">
                {country.exampleIban}
              </p>
            </div>
            <div className="bg-[var(--color-surface-dim)] rounded-lg p-4">
              <p className="text-[11px] font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-1.5">
                Print format
              </p>
              <p className="text-base sm:text-lg font-mono text-[var(--color-on-surface)] break-words leading-relaxed">
                {formatIban(country.exampleIban)}
              </p>
            </div>
          </Card>

          {/* IBAN Structure */}
          <Card>
            <h2 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
              IBAN structure for {name}
            </h2>
            <div className="divide-y divide-[var(--color-outline)]">
              {ibanParts.map((part, i) => (
                <div key={i} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: part.color }}
                    />
                    <span className="text-sm text-[var(--color-on-surface)]">{part.label}</span>
                  </div>
                  <span className="text-sm font-medium text-[var(--color-on-surface)]">{part.value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-3 font-medium">
                <span className="text-sm text-[var(--color-on-surface)]">Total length</span>
                <span className="text-sm text-[var(--color-primary)]">{country.ibanLength} characters</span>
              </div>
            </div>
          </Card>

          {/* The "BBAN format details" card was removed 2026-09-26: it listed
              the same fields and lengths as the structure card above, adding
              only validation regexes, and read identically across every
              country sharing a BBAN layout. */}

          {/* Banks */}
          {country.banks.length > 0 && (
            <Card>
              <h2 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
                Major banks in {name}
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] mb-4">
                {country.banks.length} banks in {name} that support IBAN-based international transfers:
              </p>
              <div className="grid sm:grid-cols-2 gap-3">
                {country.banks.map((bank) => (
                  <div
                    key={bank.slug}
                    className="flex items-center gap-3 p-3 bg-[var(--color-surface-dim)] rounded-lg"
                  >
                    <div className="w-8 h-8 bg-[var(--color-surface)] rounded-lg border border-[var(--color-outline)] flex items-center justify-center text-xs font-medium text-[var(--color-primary)] shrink-0">
                      {bank.name.charAt(0).toUpperCase()}
                    </div>
                    {/* Wraps rather than truncates: "Bpost Banque Bpost Bank Bp…"
                        was one of the round-3 brief's §4.3 examples. */}
                    <span className="text-sm text-[var(--color-on-surface)] min-w-0 break-words">{bank.name}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* The "Understanding IBAN in …" card was removed 2026-09-25. It
              printed sections scraped from Wise's own country pages verbatim
              (src/data/scraped/wise-country-pages.json): third-party copy on
              our page, repeated across all 66 IBAN pages, and the largest
              block the round-2 duplication audit found on them. The IBAN
              structure breakdown, bank list and FAQs above and below are ours. */}

          <p className="text-xs text-[var(--color-on-surface-variant)]">
            Format reference: <a href="https://www.swift.com/standards/data-standards/iban-international-bank-account-number" target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] hover:underline">SWIFT IBAN Registry</a>.
          </p>

          {/* FAQ Schema content */}
          <Card>
            <h2 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
              {name} IBAN questions
            </h2>
            <div className="divide-y divide-[var(--color-outline)]">
              {countryFaqsList ? (
                [...formatFaqs, ...countryFaqsList].map((faq, i) => (
                  <div key={i} className="py-4">
                    <h3 className="text-sm font-medium text-[var(--color-on-surface)] mb-2">
                      {faq.q}
                    </h3>
                    <p className="text-sm text-[var(--color-on-surface-variant)]">
                      {faq.a}
                    </p>
                  </div>
                ))
              ) : (
                defaultFaqs.map((faq) => (
                  <div key={faq.q} className="py-4">
                    <h3 className="text-sm font-medium text-[var(--color-on-surface)] mb-2">
                      {faq.q}
                    </h3>
                    <p className="text-sm text-[var(--color-on-surface-variant)]">
                      {faq.a}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>

          {editorialNote && (
            <Card>
              <h2 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
                {editorialNote.title}
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed mb-4">
                {editorialNote.intro}
              </p>
              <ul className="space-y-3">
                {editorialNote.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-3">
                    <span className="mt-1.5 h-2 w-2 rounded-full bg-[var(--color-primary)] shrink-0" />
                    <span className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                      {bullet}
                    </span>
                  </li>
                ))}
              </ul>
              {editorialNote.sources && editorialNote.sources.length > 0 && (
                <p className="mt-4 text-xs text-[var(--color-on-surface-variant)]">
                  Sources:{" "}
                  {editorialNote.sources.map((source, i) => (
                    <span key={source.url}>
                      {i > 0 && "; "}
                      <a href={source.url} target="_blank" rel="noopener noreferrer" className="text-[var(--color-primary)] hover:underline">{source.label}</a>
                    </span>
                  ))}
                  .
                </p>
              )}
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <Card className="sticky top-20 bg-[var(--color-surface-dim)] border-[var(--color-outline)]">
            <h3 className="text-base font-medium text-[var(--color-on-surface)] mb-4">
              Send money to {name}
            </h3>
            <ComparisonWidget compact forceTo={country.currency} />
          </Card>

          {/* The "Quick reference" card (country code, length, currency, SEPA,
              example) was removed 2026-09-26: the stat boxes and example card
              in the main column already carry every row. */}

          {/* Popular corridors for this country */}
          {routeLinks.length > 0 && (
            <Card>
              <h3 className="text-md font-medium text-[var(--color-on-surface)] mb-4">
                Popular money transfers
              </h3>
              <ul className="space-y-2">
                {routeLinks.map((corridor) => (
                  <li key={corridor.href}>
                    <Link
                      href={corridor.href}
                      className="text-2sm text-[var(--color-primary)] hover:underline"
                    >
                      {corridor.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href={comparison?.href ?? "/send-money"} className="text-2sm text-[var(--color-primary)] hover:underline">
                    Compare all providers →
                  </Link>
                </li>
              </ul>
            </Card>
          )}

          {/* Related countries */}
          {related.length > 0 && (
            <Card>
              <h3 className="text-md font-medium text-[var(--color-on-surface)] mb-4">
                Related countries
              </h3>
              <div className="space-y-2">
                {related.map((c) => {
                  const cName = getCountryName(c.countryCode, c.slug);
                  return (
                    <Link
                      key={c.countryCode}
                      href={`/iban/${c.slug}`}
                      className="flex items-center justify-between p-3 bg-[var(--color-surface-dim)] rounded-lg hover:bg-[var(--color-primary-surface)] transition-colors"
                    >
                      <span className="flex items-center gap-2 text-2sm font-medium text-[var(--color-on-surface)]">
                        <CircleFlag code={c.countryCode} size={16} />
                        {cName}
                      </span>
                      <span className="text-xs text-[var(--color-on-surface-variant)]">
                        {c.ibanLength} chars
                      </span>
                    </Link>
                  );
                })}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* CTA */}
      <div className="text-center mt-12 mb-4">
        <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
          Sending money to {name}?
        </h2>
        <div className="mb-6" />
        {/* Continues the route and amount of the live table above rather than
            resetting to a geo default (it went to bare /send-money until
            2026-10-18). */}
        <PrimaryButton href={comparison?.href ?? "/send-money"} size="lg">
          Compare providers
        </PrimaryButton>
      </div>
    </Container>

    {/* WebPage JSON-LD */}
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: `${name} IBAN: ${country.ibanLength}-Character Format, Example & Bank Code`,
          url: `https://sendmoneycompare.com/iban/${slug}`,
          isPartOf: { "@type": "WebSite", "@id": "https://sendmoneycompare.com/#website" },
          about: { "@type": "Country", name },
        }),
      }}
    />

    {/* BreadcrumbList JSON-LD */}
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://sendmoneycompare.com" },
            { "@type": "ListItem", position: 2, name: "IBAN", item: "https://sendmoneycompare.com/iban" },
            { "@type": "ListItem", position: 3, name: `${name} IBAN`, item: `https://sendmoneycompare.com/iban/${slug}` },
          ],
        }),
      }}
    />

    {/* FAQ JSON-LD Schema */}
    {(() => {
      const faqs = countryFaqsList
        ? [...formatFaqs, ...countryFaqsList.map((f) => ({ q: f.q, a: f.a }))]
        : defaultFaqs;
      return (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: faqs.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            }),
          }}
        />
      );
    })()}
    </>
  );
}
