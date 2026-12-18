import { CORRIDOR_CONTENT_DATE } from "@/lib/content-dates";
import { feeFreeMark } from "@/lib/fee-free-mark";
import Link from "@/components/EligibleLink";
import { FEE_NOT_PUBLISHED, unrankedLabel } from "@/lib/unranked-quotes";
import { robotsFor, bingIndexable } from "@/lib/seo-indexing";
import { corridorComparisonSummary } from "@/lib/corridor-comparison-summary";
import { withTodayTop } from "@/lib/provider-consistency";
import { resolveProviderClaimInTitle } from "@/lib/corridor-title-claims";
import { quoteFreshness } from "@/lib/quote-freshness";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  PiggyBank,
  Zap,
  Store,
  Landmark,
  Smartphone,
  Banknote,
  Home,
  Radio,
  Send,
  BadgeCheck,
  BarChart3,
  FileText,
  type LucideIcon,
} from "lucide-react";
import Container from "@/components/Container";
import Card from "@/components/Card";
import PrimaryButton from "@/components/PrimaryButton";
import ComparisonWidget from "@/components/ComparisonWidget";
import CorridorHero from "@/components/CorridorHero";
import RatingBadge from "@/components/RatingBadge";
import { getGoUrl } from "@/lib/affiliate";
import ProviderLink from "@/components/ProviderLink";
import ProviderListCollapse from "@/components/ProviderListCollapse";
import { collapsedProviders } from "@/lib/comparison-cap";
import CrossLinks from "@/components/CrossLinks";
import AffiliateDisclosure from "@/components/AffiliateDisclosure";
import MobileDetailsRail from "@/components/MobileDetailsRail";

// Revalidate every 6 hours — matches scraper cadence
export const revalidate = 21600;
import CircleFlag from "@/components/CircleFlag";
import {
  providers,
  getProviderName,
  HIDDEN_PROVIDER_SLUGS,
  getExchangeRate,
  currencies,
  popularCorridors,
} from "@/data/providers";
import { generateQuotes } from "@/lib/quotes-engine";
import { cashPickupFor, cashPickupLine } from "@/lib/cash-pickup";
import { tiedAboveLargerPayout } from "@/lib/rank-quotes";
import TiedNote from "@/components/TiedNote";
import { getBankRates, hasBankRates, getBankRatesSourceUrl } from "@/lib/bank-rates";
import { allCorridors, getCorridor, getCorridorSlug } from "@/data/corridors";
import { SITEMAP_CORRIDOR_SLUGS } from "@/lib/sitemap-allowlists";
import { swedishCorridorBlocks } from "@/data/sweden-content";
import { corridorDeepBlocks } from "@/data/corridor-deep-content";
import { getCountryDetails } from "@/data/corridor-details";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import type { Metadata } from "next";
import { fitTitle, seoDescription } from "@/lib/seo-title";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRateInsight, getProviderInsight } from "@/lib/rate-history";
import type { ProviderBadge } from "@/lib/rate-history";
import { ProviderBadgeTag, Sparkline, RateHistorySection, ProviderRateInsightLine } from "@/components/RateInsight";
import SendScoreCard, { SendScoreStrip } from "@/components/SendScoreCard";
import StickyBestCTA from "@/components/StickyBestCTA";
import RememberCorridor from "@/components/welcome-back/RememberCorridor";
import PartnerFeatureBlock from "@/components/PartnerFeatureBlock";
import SponsoredTag from "@/components/SponsoredTag";
import { qualifyingSponsorRow, routeSponsorship } from "@/data/sponsorships";
import { providerLogo } from "@/lib/provider-logo";
import { getPartnerQuote } from "@/lib/partner-quote";
import CryptoRailSection from "@/components/CryptoRailSection";

interface Props {
  params: Promise<{ corridor: string; locale: string }>;
}

import { corridorEditorialNotes } from "@/data/corridor-editorial-notes";

import { shouldNoindex, getCorridorTier } from "@/lib/corridor-tiers";
import { RANKING_CORRIDOR_SLUGS } from "@/lib/ranking-corridors";
import { corridorPageRenders, companyPageRenders } from "@/lib/route-map";
import { rateHistoryHref } from "@/lib/route-map-rates";
import { GONE_CORRIDOR_SLUGS } from "@/lib/gone-corridors";
import { CORRIDOR_PAGE_ALLOWLIST } from "@/data/corridor-page-allowlist";
import { HEAD_CORRIDOR_SLUGS } from "@/lib/head-corridors";
import { SITE_STATS } from "@/lib/site-stats";
import { formatLocalDate } from "@/lib/format-date";
import { getCorridorEditorial } from "@/data/corridor-editorial";
import { renderDataTokens } from "@/lib/ratings-tokens";
import { compareHashHref, eligibleHref, isLinkEligible, setLinkSource, trackedProviderLinkProps } from "@/lib/link-eligibility";
import { LINKABLE_COUNTRY_PAGES } from "@/lib/corridor-links";

// Resolve data tokens, then flatten to plain text for JSON-LD values.
const plainTokens = (text: string): string =>
  renderDataTokens(text).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

// Rotate a list by a stable offset derived from the page slug, so each page
// takes a different window of the same ordered list. Slicing the head instead
// gives every page the identical five links and starves the tail of the list
// of inbound links entirely.
/** A corridor page this template may link: it renders and Google may index it
 *  (CLAUDE.md rule 14). Rails filter on it before slicing, so they fill with
 *  linkable routes instead of losing their slots to unlinked text. */
function linkableCorridor(slug: string): boolean {
  return corridorPageRenders(slug) && isLinkEligible(`/send-money/${slug}`);
}

function rotate<T>(list: readonly T[], seed: string): T[] {
  if (list.length === 0) return [];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const off = h % list.length;
  return [...list.slice(off), ...list.slice(0, off)];
}

// ── Static generation ──
// Only pre-render corridors with real data (Tier 1 & 2).
// Tier 3 (zero quotes, non-editorial) returns 404 at runtime.

// dynamicParams=false: any slug outside generateStaticParams (i.e. every Tier-3
// corridor) is a real 404 rather than being rendered on demand.
//
// This route had no setting, so it defaulted to true and the entire Tier-3 tail —
// 7,346 corridors of the 8,574 defined — could be materialised by any crawler
// hitting the URL. The June 2026 pruning set the guardrail explicitly: "new
// combinatorial routes must be allowlisted not on-demand-ISR". /compare/[slug] and
// /guides/[slug] both honour it; this route was the last one that did not, and it
// is the largest combinatorial space on the site.
//
// Tier 1 and 2 are still built and served (Tier 2 noindexed unless allowlisted),
// so nothing with real comparison data 404s — only the 0-1 provider shells.
export const dynamicParams = false;

export function generateStaticParams() {
  return allCorridors
    .filter((c) => !GONE_CORRIDOR_SLUGS.has(c.slug))
    // Ceiling on the page set: new scraped routes add quotes, never pages.
    .filter((c) => CORRIDOR_PAGE_ALLOWLIST.has(c.slug))
    .filter(
      (c) =>
        getCorridorTier(c.slug, c.fromCurrency, c.toCurrency, c.isCountryPage) <= 2 ||
        // Corridors rescued on Sep 1 because they RANK (positions 3.0-8.8) are
        // Tier 3 by provider count, so this filter excluded them — and with
        // dynamicParams=false that meant no prerender at all. They shipped a
        // content-free 200 shell ("Loading..." + chrome, no <h1>): a soft 404 at
        // position 3, which is worse than the hard 404 the rescue replaced.
        RANKING_CORRIDOR_SLUGS.has(c.slug),
    )
    .map((c) => ({ corridor: c.slug }));
}

// Corridor → most relevant news article. Drives the "In the news" callout
// shown under the editorial note. Keep this list short and timely.
const corridorRelatedNews: Record<string, { slug: string; label: string }> = {
  "uk-to-pakistan": {
    slug: "pakistan-record-41-billion-remittance-2026",
    label: "Pakistan on track for a record $41B remittance year — cheapest way to send GBP to PKR",
  },
  "usa-to-pakistan": {
    slug: "pakistan-record-41-billion-remittance-2026",
    label: "Pakistan on track for a record $41B remittance year (Apr 2026)",
  },
};

const corridorSeoOverrides: Record<string, { title: string; description: string; ogTitle: string; ogDescription: string; keywords: string }> = {
  "usa-to-pakistan": {
    title: "Cheapest Way to Send Money USA to Pakistan — USD→PKR Rates (2026)",
    description:
      "Compare USD to PKR provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    ogTitle: "USA→Pakistan: Who Gives the Best USD→PKR Rate?",
    ogDescription:
      "Compare USD to PKR provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    keywords:
      "send money USA to Pakistan, USD to PKR, cheapest way to send money to Pakistan, money transfer Pakistan, remittance to Pakistan, USD PKR exchange rate",
  },
  "usa-to-india": {
    title: "Cheapest Way to Send Money USA to India — USD→INR Rates (2026)",
    description:
      "Compare today's USD to INR quotes from 15+ providers side by side: rupees delivered, fees and delivery speed. Quotes are collected every 6 hours.",
    ogTitle: "USA→India: Who Gives the Best USD→INR Rate?",
    ogDescription:
      "Compare USD to INR provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    keywords:
      "send money USA to India, USD to INR, cheapest way to send money to India, money transfer India, remittance to India, USD INR exchange rate",
  },
  "usa-to-mexico": {
    title: "Cheapest Way to Send Money USA to Mexico — USD→MXN Rates (2026)",
    description:
      "USD to MXN rates from Wise, Remitly, Xoom & more — SPEI instant deposits available. Compare fees and total cost from 15+ providers.",
    ogTitle: "USA→Mexico: Who Gives the Best USD→MXN Rate?",
    ogDescription:
      "Compare USD to MXN rates from 15+ providers. Find the cheapest way to send money from USA to Mexico with SPEI instant delivery.",
    keywords:
      "send money USA to Mexico, USD to MXN, cheapest way to send money to Mexico, money transfer Mexico, remittance to Mexico, USD MXN exchange rate, SPEI transfer, Oxxo cash pickup",
  },
  "usa-to-philippines": {
    title: "Cheapest Way to Send Money USA to Philippines — USD→PHP Rates (2026)",
    description:
      "Compare USD to PHP provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    ogTitle: "USA→Philippines: Who Gives the Best USD→PHP Rate?",
    ogDescription:
      "Compare USD to PHP provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    keywords:
      "send money USA to Philippines, USD to PHP, cheapest way to send money to Philippines, money transfer Philippines, remittance to Philippines, GCash transfer, USD PHP exchange rate",
  },
  "uk-to-europe": {
    title: "Cheapest Way to Send Money UK to Europe — GBP→EUR Rates (2026)",
    description:
      "GBP to EUR rates from Wise, Revolut & 10+ providers. SEPA transfers with fees from 0%. Compare real-time rates — collected every 6 hours.",
    ogTitle: "UK→Europe: Who Gives the Best GBP→EUR Rate?",
    ogDescription:
      "Compare GBP to EUR rates from 15+ providers. Find the cheapest SEPA transfer from UK to Europe with the lowest fees.",
    keywords:
      "send money UK to Europe, GBP to EUR, cheapest way to send money to Europe, SEPA transfer from UK, money transfer Europe, GBP EUR exchange rate, post-Brexit transfers",
  },
  "uk-to-india": {
    title: "Cheapest Way to Send Money UK to India — GBP→INR Rates (2026)",
    description:
      "Compare today's GBP to INR quotes from 15+ providers side by side: rupees delivered, fees and delivery speed. Quotes are collected every 6 hours.",
    ogTitle: "UK→India: Who Gives the Best GBP→INR Rate?",
    ogDescription:
      "Compare GBP to INR provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    keywords:
      "send money UK to India, send money from UK to India, money transfer UK to India, money to India from UK, best money transfer to India from UK, cheapest way to send money to India from UK, transfer money from UK to India, wire transfer from UK to India, GBP to INR, sending money from UK to India, how to send money from UK to India, best way to transfer money from UK to India, online money transfer from UK to India",
  },
  "canada-to-india": {
    title: "Cheapest Way to Send Money Canada to India — CAD→INR Rates (2026)",
    description:
      "CAD to INR rates from Wise, Remitly, WorldRemit & more. Fund via Interac e-Transfer, IMPS delivery. See who gives the most rupees.",
    ogTitle: "Canada→India: Who Gives the Best CAD→INR Rate?",
    ogDescription:
      "Compare CAD to INR rates from 10+ providers. Find the cheapest way to send money from Canada to India with Interac funding.",
    keywords:
      "send money Canada to India, CAD to INR, cheapest way to send money to India from Canada, money transfer India, remittance to India, CAD INR exchange rate, Interac e-Transfer",
  },
  "australia-to-india": {
    title: "Cheapest Way to Send Money Australia to India — AUD→INR Rates (2026)",
    description:
      "AUD to INR rates from Wise, Remitly & 10+ providers. PayID funding, IMPS instant delivery. Compare fees and total cost.",
    ogTitle: "Australia→India: Who Gives the Best AUD→INR Rate?",
    ogDescription:
      "Compare AUD to INR rates from 10+ providers. Find the cheapest way to send money from Australia to India with PayID funding.",
    keywords:
      "send money Australia to India, AUD to INR, cheapest way to send money to India from Australia, money transfer India, remittance to India, AUD INR exchange rate, POLi transfer, PayID",
  },
  "usa-to-nigeria": {
    title: "Cheapest Way to Send Money USA to Nigeria — USD→NGN Rates (2026)",
    description:
      "USD to NGN rates from Wise, Remitly, Lemfi & more. NGN rates vary 10%+ between providers — compare before you send. Quotes collected every 6 hrs.",
    ogTitle: "USA→Nigeria: Who Gives the Best USD→NGN Rate?",
    ogDescription:
      "Compare real-time USD to NGN rates from 10+ providers. NGN rates vary by 10%+ — find the most naira for your dollar today.",
    keywords:
      "send money USA to Nigeria, USD to NGN, cheapest way to send money to Nigeria, money transfer Nigeria, remittance to Nigeria, USD NGN exchange rate, naira transfer, Lemfi Nigeria",
  },
  "usa-to-bangladesh": {
    title: "Cheapest Way to Send Money USA to Bangladesh — USD→BDT Rates (2026)",
    description:
      "USD to BDT rates from Remitly, Wise, ACE & 10+ providers. Direct bKash transfers — funds arrive in minutes. Compare fees and total cost.",
    ogTitle: "USA→Bangladesh: Who Gives the Best USD→BDT Rate?",
    ogDescription:
      "Compare USD to BDT rates from 10+ providers. Send directly to bKash in minutes. Find the most taka for your dollar today.",
    keywords:
      "send money USA to Bangladesh, USD to BDT, cheapest way to send money to Bangladesh, money transfer Bangladesh, remittance Bangladesh, bKash transfer from USA, USD BDT exchange rate, ACE Money Transfer Bangladesh",
  },
  "usa-to-europe": {
    title: "Cheapest Way to Send Money USA to Europe — USD→EUR Rates (2026)",
    description:
      "USD to EUR rates from Wise, OFX, XE & 10+ providers. SEPA delivery in 1 day. Save $40–$70 per transfer vs US bank wires.",
    ogTitle: "USA→Europe: Who Gives the Best USD→EUR Rate?",
    ogDescription:
      "Compare USD to EUR rates from 10+ providers. SEPA delivery in 1 business day. Save 80% versus bank wire transfers.",
    keywords:
      "send money USA to Europe, USD to EUR, cheapest way to send money to Europe, SEPA transfer from USA, money transfer Europe, USD EUR exchange rate, wire money to Europe, best way to send money to Europe from USA",
  },
  "uk-to-pakistan": {
    title: "Cheapest Way to Send Money UK to Pakistan — GBP→PKR Rates (2026)",
    description:
      "GBP to PKR rates from ACE, Wise, WorldRemit & Remitly. Direct JazzCash and Easypaisa delivery. Compare 10+ FCA-regulated providers.",
    ogTitle: "UK→Pakistan: Who Gives the Best GBP→PKR Rate?",
    ogDescription:
      "Compare GBP to PKR rates from 10+ providers. Send to JazzCash or Easypaisa in minutes. Find the most rupees per pound today.",
    keywords:
      "send money UK to Pakistan, GBP to PKR, cheapest way to send money to Pakistan from UK, money transfer Pakistan, JazzCash from UK, Easypaisa from UK, GBP PKR exchange rate, ACE Money Transfer Pakistan",
  },
  "uk-to-nigeria": {
    title: "Cheapest Way to Send Money UK to Nigeria — GBP→NGN Rates (2026)",
    description:
      "Compare GBP to NGN provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    ogTitle: "UK→Nigeria: Who Gives the Best GBP→NGN Rate?",
    ogDescription:
      "Compare GBP to NGN provider estimates, fees and recipient requirements. Check delivery options and final quotes for your transfer.",
    keywords:
      "send money UK to Nigeria, GBP to NGN, cheapest way to send money to Nigeria from UK, Lemfi UK Nigeria, money transfer Nigeria, GBP NGN exchange rate, naira exchange rate UK, remittance to Nigeria from UK",
  },
  "australia-to-philippines": {
    title: "Cheapest Way to Send Money Australia to Philippines — AUD→PHP Rates (2026)",
    description:
      "AUD to PHP rates from Wise, Remitly & more. Direct GCash transfers available. Save A$50–A$80 per A$1,000 vs banks.",
    ogTitle: "Australia→Philippines: Who Gives the Best AUD→PHP Rate?",
    ogDescription:
      "Compare AUD to PHP rates from 10+ providers. Send to GCash in minutes, and see who pays the most pesos today.",
    keywords:
      "send money Australia to Philippines, AUD to PHP, cheapest way to send money to Philippines from Australia, GCash from Australia, Instarem AUD PHP, money transfer Philippines, AUD PHP exchange rate",
  },
  "usa-to-brazil": {
    title: "Cheapest Way to Send Money USA to Brazil — USD→BRL Rates (2026)",
    description:
      "USD to BRL rates from Wise, Remitly, Western Union & 10+ providers. PIX instant delivery. BRL volatile — compare before every send.",
    ogTitle: "USA→Brazil: Who Gives the Best USD→BRL Rate?",
    ogDescription:
      "Compare USD to BRL rates from 10+ providers. PIX delivery in seconds. Find the most reais per dollar today.",
    keywords:
      "send money USA to Brazil, USD to BRL, cheapest way to send money to Brazil, PIX transfer from USA, money transfer Brazil, USD BRL exchange rate, remittance to Brazil, reais transfer",
  },
  "usa-to-kenya": {
    title: "Cheapest Way to Send Money USA to Kenya — USD→KES Rates (2026)",
    description:
      "USD to KES rates from Sendwave, WorldRemit, Remitly & Wise. Direct M-Pesa in minutes. Sendwave charges zero fees for M-Pesa delivery.",
    ogTitle: "USA→Kenya: Who Gives the Best USD→KES Rate?",
    ogDescription:
      "Compare USD to KES rates from 10+ providers. Send to M-Pesa in minutes. Sendwave offers zero-fee M-Pesa transfers to Kenya.",
    keywords:
      "send money USA to Kenya, USD to KES, cheapest way to send money to Kenya, M-Pesa transfer from USA, Sendwave Kenya, WorldRemit Kenya, money transfer Kenya, USD KES exchange rate",
  },
  "canada-to-philippines": {
    title: "Cheapest Way to Send Money Canada to Philippines — CAD→PHP Rates (2026)",
    description:
      "CAD to PHP rates from Remitly, Wise & more. GCash delivery via Interac e-Transfer. Save C$60–C$100 vs Canadian banks.",
    ogTitle: "Canada→Philippines: Who Gives the Best CAD→PHP Rate?",
    ogDescription:
      "Compare CAD to PHP rates from 10+ providers. Fund via Interac e-Transfer, send to GCash in minutes. Find the best rate today.",
    keywords:
      "send money Canada to Philippines, CAD to PHP, cheapest way to send money to Philippines from Canada, GCash from Canada, Interac transfer Philippines, Instarem CAD PHP, money transfer Philippines, CAD PHP exchange rate",
  },
  "uk-to-bangladesh": {
    title: "Cheapest Way to Send Money UK to Bangladesh — GBP→BDT Rates (2026)",
    description:
      "GBP to BDT rates from ACE, WorldRemit, Wise & Remitly. Direct bKash in minutes. Bangladesh 2.5% remittance incentive applies.",
    ogTitle: "UK→Bangladesh: Who Gives the Best GBP→BDT Rate?",
    ogDescription:
      "Compare GBP to BDT rates from 10+ providers. Send directly to bKash in minutes. Get Bangladesh's 2.5% remittance cash incentive.",
    keywords:
      "send money UK to Bangladesh, GBP to BDT, cheapest way to send money to Bangladesh from UK, bKash from UK, ACE Money Transfer Bangladesh, money transfer Bangladesh, GBP BDT exchange rate",
  },
  "uae-to-india": {
    title: "Cheapest Way to Send Money UAE to India — AED→INR Rates (2026)",
    description:
      "AED to INR rates from Wise, Remitly, Al Ansari & 10+ providers. IMPS instant delivery. Competition intense — compare before every send.",
    ogTitle: "UAE→India: Who Gives the Best AED→INR Rate?",
    ogDescription:
      "Compare AED to INR rates from 10+ providers. IMPS instant delivery to Indian banks. Find the most rupees per dirham today.",
    keywords:
      "send money UAE to India, AED to INR, cheapest way to send money from UAE to India, Al Ansari Exchange, money transfer India from UAE, AED INR exchange rate, IMPS transfer, remittance India UAE",
  },
  "uae-to-pakistan": {
    title: "Cheapest Way to Send Money UAE to Pakistan — AED→PKR Rates (2026)",
    description:
      "AED to PKR rates from ACE, Wise, Remitly & Al Ansari. JazzCash and Easypaisa delivery. PKR volatile — compare every time.",
    ogTitle: "UAE→Pakistan: Who Gives the Best AED→PKR Rate?",
    ogDescription:
      "Compare AED to PKR rates from 10+ providers. Send to JazzCash and Easypaisa. Find the most rupees per dirham today.",
    keywords:
      "send money UAE to Pakistan, AED to PKR, cheapest way to send money from UAE to Pakistan, ACE Money Transfer UAE Pakistan, JazzCash from UAE, Easypaisa from UAE, AED PKR exchange rate",
  },
  "uae-to-philippines": {
    title: "Cheapest Way to Send Money UAE to Philippines — AED→PHP Rates (2026)",
    description:
      "AED to PHP rates from Remitly, LuLu Exchange, Al Ansari & more. Direct GCash and Maya delivery. Compare fees from 10+ providers.",
    ogTitle: "UAE→Philippines: Who Gives the Best AED→PHP Rate?",
    ogDescription:
      "Compare AED to PHP rates from 10+ providers. Send to GCash in minutes from the UAE. Find the most pesos per dirham today.",
    keywords:
      "send money UAE to Philippines, AED to PHP, cheapest way to send money from UAE to Philippines, GCash from UAE, LuLu Exchange Philippines, money transfer Philippines UAE, AED PHP exchange rate",
  },
  "saudi-arabia-to-india": {
    title: "Cheapest Way to Send Money Saudi Arabia to India — SAR→INR Rates (2026)",
    description:
      "SAR to INR rates from Lulu Exchange, Al Rajhi, Wise & more. IMPS instant delivery. SAR pegged to USD — compare margins carefully.",
    ogTitle: "Saudi Arabia→India: Who Gives the Best SAR→INR Rate?",
    ogDescription:
      "Compare SAR to INR rates from 10+ providers. IMPS delivery to all Indian banks. Find the most rupees per riyal today.",
    keywords:
      "send money Saudi Arabia to India, SAR to INR, cheapest way to send money from Saudi Arabia to India, Lulu Exchange Saudi India, Al Rajhi remittance India, money transfer India Saudi, SAR INR exchange rate",
  },
  "saudi-arabia-to-pakistan": {
    title: "Cheapest Way to Send Money Saudi Arabia to Pakistan — SAR→PKR Rates (2026)",
    description:
      "SAR to PKR rates from Al Rajhi, ACE, Wise & more. JazzCash and Easypaisa delivery. PKR volatile — compare at time of sending.",
    ogTitle: "Saudi Arabia→Pakistan: Who Gives the Best SAR→PKR Rate?",
    ogDescription:
      "Compare SAR to PKR rates from 10+ providers. Send to JazzCash and Easypaisa. Find the most rupees per riyal today.",
    keywords:
      "send money Saudi Arabia to Pakistan, SAR to PKR, cheapest way to send money from Saudi Arabia to Pakistan, Al Rajhi Pakistan, ACE Money Transfer Saudi Pakistan, JazzCash from Saudi, SAR PKR exchange rate",
  },
  "usa-to-uk": {
    title: "Cheapest Way to Send Money USA to UK — USD→GBP Rates (2026)",
    description:
      "USD to GBP rates from Wise, OFX, Remitly & 10+ providers. Faster Payments delivery in minutes. See who gives the most pounds.",
    ogTitle: "USA→UK: Who Gives the Best USD→GBP Rate?",
    ogDescription:
      "Compare USD to GBP rates from 15+ providers. Faster Payments delivery to UK banks. Find the most pounds per dollar today.",
    keywords:
      "send money USA to UK, USD to GBP, cheapest way to send money from USA to UK, Wise USA UK, OFX USD GBP, money transfer USA UK, USD GBP exchange rate, Faster Payments from USA",
  },
  "saudi-arabia-to-bangladesh": {
    title: "Cheapest Way to Send Money Saudi Arabia to Bangladesh — SAR→BDT Rates (2026)",
    description:
      "SAR to BDT rates from Al Rajhi, ACE, Wise. Direct bKash delivery. Recipients get Bangladesh's 2.5% government remittance bonus.",
    ogTitle: "Saudi Arabia→Bangladesh: Who Gives the Best SAR→BDT Rate?",
    ogDescription:
      "Compare SAR to BDT rates. Send to bKash from Saudi Arabia. Recipients earn 2.5% government incentive on formal remittances.",
    keywords:
      "send money Saudi Arabia to Bangladesh, SAR to BDT, cheapest way to send money Saudi Bangladesh, bKash from Saudi, Al Rajhi Bangladesh, SAR BDT exchange rate, Bangladesh remittance incentive",
  },
  "saudi-arabia-to-egypt": {
    title: "Cheapest Way to Send Money Saudi Arabia to Egypt — SAR→EGP Rates (2026)",
    description:
      "SAR to EGP rates from Lulu Exchange, Al Rajhi, Wise. InstaPay instant delivery. EGP floating rate — compare carefully.",
    ogTitle: "Saudi Arabia→Egypt: Who Gives the Best SAR→EGP Rate?",
    ogDescription:
      "Compare SAR to EGP rates from multiple providers. InstaPay delivery to Egyptian banks. Find the most pounds per riyal today.",
    keywords:
      "send money Saudi Arabia to Egypt, SAR to EGP, cheapest way to send money Saudi Egypt, InstaPay Egypt, Al Rajhi Egypt, SAR EGP exchange rate, Egypt remittance",
  },
  "singapore-to-india": {
    title: "Cheapest Way to Send Money Singapore to India — SGD→INR Rates (2026)",
    description:
      "SGD to INR rates from Wise, Remitly & more. IMPS instant delivery. PayNow funding supported. Compare fees from 10+ providers.",
    ogTitle: "Singapore→India: Who Gives the Best SGD→INR Rate?",
    ogDescription:
      "Compare SGD to INR rates from 10+ providers. IMPS instant delivery to Indian banks. Find the most rupees per Singapore dollar today.",
    keywords:
      "send money Singapore to India, SGD to INR, cheapest way to send money Singapore India, Instarem Singapore India, Wise SGD INR, IMPS delivery, PayNow transfer India",
  },
  "singapore-to-philippines": {
    title: "Cheapest Way to Send Money Singapore to Philippines — SGD→PHP Rates (2026)",
    description:
      "Compare the cheapest ways to send money from Singapore to the Philippines in 2026. SGD to PHP rates from Remitly, Wise & more. Direct GCash delivery. PayNow funding accepted.",
    ogTitle: "Singapore→Philippines: Who Gives the Best SGD→PHP Rate?",
    ogDescription:
      "Compare SGD to PHP rates from 10+ providers. Send to GCash in minutes from Singapore. Find the most pesos per Singapore dollar.",
    keywords:
      "send money Singapore to Philippines, SGD to PHP, cheapest way to send money Singapore Philippines, GCash from Singapore, Instarem Philippines, SGD PHP exchange rate",
  },
  "singapore-to-indonesia": {
    title: "Cheapest Way to Send Money Singapore to Indonesia — SGD→IDR Rates (2026)",
    description:
      "SGD to IDR rates from Wise, Remitly & more. Deposit to BCA, BRI, Mandiri. BI-FAST instant settlement. Compare fees today.",
    ogTitle: "Singapore→Indonesia: Who Gives the Best SGD→IDR Rate?",
    ogDescription:
      "Compare SGD to IDR rates from multiple providers. Fast delivery to BCA and BRI. Find the most rupiah per Singapore dollar today.",
    keywords:
      "send money Singapore to Indonesia, SGD to IDR, cheapest way to send money Singapore Indonesia, Instarem Indonesia, BCA transfer, SGD IDR exchange rate, BI-FAST",
  },
  "new-zealand-to-india": {
    title: "Cheapest Way to Send Money New Zealand to India — NZD→INR Rates (2026)",
    description:
      "Compare the cheapest ways to send money from New Zealand to India in 2026. NZD to INR rates from Wise, Remitly & more. IMPS instant delivery to Indian banks.",
    ogTitle: "New Zealand→India: Who Gives the Best NZD→INR Rate?",
    ogDescription:
      "Compare NZD to INR rates from multiple providers. IMPS delivery to all Indian banks. Find the most rupees per NZ dollar today.",
    keywords:
      "send money New Zealand to India, NZD to INR, cheapest way to send money NZ India, Wise NZD INR, Instarem New Zealand, money transfer NZ India",
  },
  "new-zealand-to-philippines": {
    title: "Cheapest Way to Send Money New Zealand to Philippines — NZD→PHP Rates (2026)",
    description:
      "Compare the cheapest ways to send money from New Zealand to the Philippines in 2026. NZD to PHP rates from Wise, Remitly, WorldRemit. GCash delivery supported.",
    ogTitle: "New Zealand→Philippines: Who Gives the Best NZD→PHP Rate?",
    ogDescription:
      "Compare NZD to PHP rates from multiple providers. Send to GCash from New Zealand. Find the most pesos per NZ dollar.",
    keywords:
      "send money New Zealand to Philippines, NZD to PHP, cheapest way to send money NZ Philippines, GCash from NZ, Wise NZD PHP, money transfer NZ Philippines",
  },
  "new-zealand-to-fiji": {
    title: "Cheapest Way to Send Money New Zealand to Fiji — NZD→FJD Rates (2026)",
    description:
      "Compare the cheapest ways to send money from New Zealand to Fiji in 2026. NZD to FJD rates from Wise, Western Union, and specialist providers. Bank deposit and cash pickup options.",
    ogTitle: "New Zealand→Fiji: Who Gives the Best NZD→FJD Rate?",
    ogDescription:
      "Compare NZD to FJD rates. Send to Fijian bank accounts or cash pickup locations. Find the cheapest NZ to Fiji transfer.",
    keywords:
      "send money New Zealand to Fiji, NZD to FJD, cheapest way to send money NZ Fiji, Wise NZD FJD, Western Union Fiji, money transfer NZ Fiji, Pacific remittance",
  },
  "uk-to-philippines": {
    title: "Cheapest Way to Send Money UK to Philippines — GBP→PHP Rates (2026)",
    description:
      "GBP to PHP rates from Wise, Remitly, WorldRemit. Direct GCash and Maya delivery. Faster Payments funding. Compare 19+ providers.",
    ogTitle: "UK→Philippines: Who Gives the Best GBP→PHP Rate?",
    ogDescription:
      "Compare GBP to PHP rates from 19+ providers. Send to GCash in minutes from the UK. Find the most pesos per pound today.",
    keywords:
      "send money UK to Philippines, GBP to PHP, cheapest way to send money UK Philippines, GCash from UK, Wise GBP PHP, Remitly UK Philippines, Faster Payments Philippines",
  },
  "europe-to-india": {
    title: "Cheapest Way to Send Money Europe to India — EUR→INR Rates (2026)",
    description:
      "EUR to INR rates from Wise, Remitly & 18+ providers. SEPA funding, IMPS instant delivery. Compare fees and total cost.",
    ogTitle: "Europe→India: Who Gives the Best EUR→INR Rate?",
    ogDescription:
      "Compare EUR to INR rates from 18+ providers. SEPA funding and IMPS delivery. Find the most rupees per euro today.",
    keywords:
      "send money Europe to India, EUR to INR, cheapest way to send money Europe India, SEPA transfer India, Wise EUR INR, Instarem Europe, money transfer Europe India",
  },
  "europe-to-philippines": {
    title: "Cheapest Way to Send Money Europe to Philippines — EUR→PHP Rates (2026)",
    description:
      "EUR to PHP rates from Wise, Remitly, WorldRemit. SEPA funding, direct GCash delivery. Compare 16+ providers — quotes collected every 6 hrs.",
    ogTitle: "Europe→Philippines: Who Gives the Best EUR→PHP Rate?",
    ogDescription:
      "Compare EUR to PHP rates from 16+ providers. Send to GCash from Europe via SEPA. Find the most pesos per euro today.",
    keywords:
      "send money Europe to Philippines, EUR to PHP, cheapest way to send money Europe Philippines, GCash from Europe, SEPA Philippines transfer, Wise EUR PHP, OFW remittance Europe",
  },
  "europe-to-nigeria": {
    title: "Cheapest Way to Send Money Europe to Nigeria — EUR→NGN Rates (2026)",
    description:
      "EUR to NGN rates from Lemfi, Wise, WorldRemit. SEPA funding. Naira volatile — compare live rates from 11+ providers.",
    ogTitle: "Europe→Nigeria: Who Gives the Best EUR→NGN Rate?",
    ogDescription:
      "Compare EUR to NGN rates from 11+ providers. SEPA funding, bank deposit delivery. Navigate naira volatility with real-time comparison.",
    keywords:
      "send money Europe to Nigeria, EUR to NGN, cheapest way to send money Europe Nigeria, Lemfi Europe Nigeria, Wise EUR NGN, SEPA Nigeria transfer, naira exchange rate",
  },
  "europe-to-pakistan": {
    title: "Cheapest Way to Send Money Europe to Pakistan — EUR→PKR Rates (2026)",
    description:
      "EUR to PKR rates from ACE, Wise, Remitly. SEPA funding, JazzCash and Easypaisa delivery. Compare 10+ providers today.",
    ogTitle: "Europe→Pakistan: Who Gives the Best EUR→PKR Rate?",
    ogDescription:
      "Compare EUR to PKR rates from 10+ providers. Send to JazzCash and Easypaisa via SEPA. Find the most rupees per euro today.",
    keywords:
      "send money Europe to Pakistan, EUR to PKR, cheapest way to send money Europe Pakistan, JazzCash from Europe, ACE Money Transfer Europe, SEPA Pakistan, EUR PKR exchange rate",
  },
  "usa-to-ghana": {
    title: "Cheapest Way to Send Money USA to Ghana — USD→GHS Rates (2026)",
    description:
      "USD to GHS rates from Sendwave, Wise, Remitly & WorldRemit. Direct MTN MoMo delivery. Zero-fee options available.",
    ogTitle: "USA→Ghana: Who Gives the Best USD→GHS Rate?",
    ogDescription:
      "Compare USD to GHS rates from 14+ providers. Send to MTN MoMo instantly. Zero-fee transfer options from the US to Ghana.",
    keywords:
      "send money USA to Ghana, USD to GHS, cheapest way to send money US Ghana, MTN MoMo from USA, Sendwave Ghana, Wise USD GHS, money transfer USA Ghana, cedi exchange rate",
  },
  "usa-to-colombia": {
    title: "Cheapest Way to Send Money USA to Colombia — USD→COP Rates (2026)",
    description:
      "USD to COP rates from Wise, Remitly, Xoom. Direct Nequi and Daviplata delivery. Transfiya instant settlement. Compare today.",
    ogTitle: "USA→Colombia: Who Gives the Best USD→COP Rate?",
    ogDescription:
      "Compare USD to COP rates from 12+ providers. Send to Nequi and Daviplata in minutes. Find the most pesos per dollar today.",
    keywords:
      "send money USA to Colombia, USD to COP, cheapest way to send money US Colombia, Nequi from USA, Daviplata transfer, Wise USD COP, Remitly Colombia, COP exchange rate",
  },
  "uae-to-bangladesh": {
    title: "Cheapest Way to Send Money UAE to Bangladesh — AED→BDT Rates (2026)",
    description:
      "AED to BDT rates from Al Ansari, ACE, Wise. bKash delivery from UAE. Recipients get Bangladesh's 2.5% government remittance bonus.",
    ogTitle: "UAE→Bangladesh: Who Gives the Best AED→BDT Rate?",
    ogDescription:
      "Compare AED to BDT rates. Send to bKash from UAE. Recipients earn Bangladesh's 2.5% remittance incentive through legal channels.",
    keywords:
      "send money UAE to Bangladesh, AED to BDT, cheapest way to send money UAE Bangladesh, bKash from UAE, Al Ansari Bangladesh, AED BDT exchange rate, Bangladesh remittance incentive",
  },
  "canada-to-pakistan": {
    title: "Cheapest Way to Send Money Canada to Pakistan — CAD→PKR Rates (2026)",
    description:
      "CAD to PKR rates from Wise, Remitly, ACE. Interac funding, JazzCash and Easypaisa delivery. Compare fees from multiple providers.",
    ogTitle: "Canada→Pakistan: Who Gives the Best CAD→PKR Rate?",
    ogDescription:
      "Compare CAD to PKR rates from multiple providers. Fund via Interac, deliver to JazzCash. Find the most rupees per Canadian dollar.",
    keywords:
      "send money Canada to Pakistan, CAD to PKR, cheapest way to send money Canada Pakistan, JazzCash from Canada, Interac Pakistan transfer, Wise CAD PKR, ACE Money Transfer Canada",
  },
  "australia-to-pakistan": {
    title: "Cheapest Way to Send Money Australia to Pakistan — AUD→PKR Rates (2026)",
    description:
      "AUD to PKR rates from Wise, Remitly, WorldRemit. PayID funding, JazzCash and Easypaisa delivery. Compare fees today.",
    ogTitle: "Australia→Pakistan: Who Gives the Best AUD→PKR Rate?",
    ogDescription:
      "Compare AUD to PKR rates from multiple providers. PayID funding, JazzCash delivery. Find the most rupees per Australian dollar.",
    keywords:
      "send money Australia to Pakistan, AUD to PKR, cheapest way to send money Australia Pakistan, JazzCash from Australia, PayID Pakistan, Wise AUD PKR, AUSTRAC remittance",
  },
  "uae-to-egypt": {
    title: "Cheapest Way to Send Money UAE to Egypt — AED→EGP Rates (2026)",
    description:
      "AED to EGP rates from Al Ansari, Wise, Remitly. InstaPay instant delivery. EGP floating rate — compare live rates today.",
    ogTitle: "UAE→Egypt: Who Gives the Best AED→EGP Rate?",
    ogDescription:
      "Compare AED to EGP rates from multiple providers. InstaPay delivery to Egyptian banks. Navigate EGP volatility with real-time comparison.",
    keywords:
      "send money UAE to Egypt, AED to EGP, cheapest way to send money UAE Egypt, InstaPay Egypt, Al Ansari Egypt, AED EGP exchange rate, Egypt remittance UAE",
  },
  "saudi-arabia-to-philippines": {
    title: "Cheapest Way to Send Money Saudi Arabia to Philippines — SAR→PHP Rates (2026)",
    description:
      "SAR to PHP rates from Al Rajhi, Wise, Remitly. Direct GCash delivery. Over 1M Filipino OFWs in Saudi — compare fees today.",
    ogTitle: "Saudi Arabia→Philippines: Who Gives the Best SAR→PHP Rate?",
    ogDescription:
      "Compare SAR to PHP rates. Send to GCash from Saudi Arabia. Find the most pesos per riyal for Filipino OFWs.",
    keywords:
      "send money Saudi Arabia to Philippines, SAR to PHP, cheapest way to send money Saudi Philippines, GCash from Saudi, Al Rajhi Philippines, OFW remittance Saudi, SAR PHP exchange rate",
  },
  "uk-to-ghana": {
    title: "Cheapest Way to Send Money UK to Ghana — GBP→GHS Rates (2026)",
    description:
      "GBP to GHS rates from Sendwave, WorldRemit, Wise. Direct MTN MoMo delivery. FCA-regulated providers. Compare fees today.",
    ogTitle: "UK→Ghana: Who Gives the Best GBP→GHS Rate?",
    ogDescription:
      "Compare GBP to GHS rates from multiple providers. Send to MTN MoMo instantly from the UK. FCA-regulated providers.",
    keywords:
      "send money UK to Ghana, GBP to GHS, cheapest way to send money UK Ghana, MTN MoMo from UK, Sendwave Ghana, WorldRemit GHS, cedi exchange rate, FCA money transfer",
  },
  "canada-to-nigeria": {
    title: "Cheapest Way to Send Money Canada to Nigeria — CAD→NGN Rates (2026)",
    description:
      "CAD to NGN rates from Lemfi, Wise, WorldRemit. Interac funding. Naira volatile — compare live rates before every transfer.",
    ogTitle: "Canada→Nigeria: Who Gives the Best CAD→NGN Rate?",
    ogDescription:
      "Compare CAD to NGN rates from multiple providers. Interac funding, bank deposit delivery. Navigate naira volatility with real-time comparison.",
    keywords:
      "send money Canada to Nigeria, CAD to NGN, cheapest way to send money Canada Nigeria, Lemfi Canada Nigeria, Wise CAD NGN, Interac Nigeria transfer, naira exchange rate Canada",
  },
  "australia-to-uk": {
    title: "Cheapest Way to Send Money Australia to UK — AUD→GBP Rates (2026)",
    description:
      "AUD to GBP rates from OFX, Wise, Revolut. PayID funding, Faster Payments delivery to UK banks. Compare fees today.",
    ogTitle: "Australia→UK: Who Gives the Best AUD→GBP Rate?",
    ogDescription:
      "Compare AUD to GBP rates from multiple providers. PayID funding, Faster Payments delivery. Find the most pounds per Australian dollar.",
    keywords:
      "send money Australia to UK, AUD to GBP, cheapest way to send money Australia UK, OFX AUD GBP, Wise Australia UK, PayID UK transfer, Faster Payments from Australia",
  },
  "singapore-to-bangladesh": {
    title: "Cheapest Way to Send Money Singapore to Bangladesh — SGD→BDT Rates (2026)",
    description:
      "SGD to BDT rates from Wise, Remitly & more. bKash delivery. Recipients get Bangladesh's 2.5% government remittance bonus.",
    ogTitle: "Singapore→Bangladesh: Who Gives the Best SGD→BDT Rate?",
    ogDescription:
      "Compare SGD to BDT rates. Send to bKash from Singapore. Recipients earn Bangladesh's 2.5% remittance incentive.",
    keywords:
      "send money Singapore to Bangladesh, SGD to BDT, cheapest way to send money Singapore Bangladesh, bKash from Singapore, Instarem Bangladesh, SGD BDT exchange rate, MAS licensed",
  },
  "send-money-to-morocco": {
    title: "Best Way to Send Money to Morocco (2026) — Fees, Rates & Cash Pickup",
    description:
      "Live MAD rates from Wise, Remitly, Western Union & more. Bank deposit vs cash pickup options. Compare provider fees — quotes collected every 6 hrs.",
    ogTitle: "Send Money to Morocco: Who Gives the Best MAD Rate?",
    ogDescription:
      "Compare live MAD rates from 10+ providers. Bank deposit vs cash pickup options. Find the cheapest way to send money to Morocco.",
    keywords:
      "send money to Morocco, cheapest way to send money to Morocco, money transfer Morocco, MAD exchange rate, cash pickup Morocco, Western Union Morocco, Remitly Morocco, bank transfer Morocco",
  },
  // --- Country page overrides targeting generic "send money to X" queries ---
  "send-money-to-pakistan": {
    title: "Cheapest Way to Send Money to Pakistan (2026) — Compare 15+ Providers",
    description:
      "Compare today's PKR quotes from 15+ providers side by side: rupees delivered, fees and speed for JazzCash, Easypaisa and bank deposit. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Pakistan — Who Gives the Most PKR?",
    ogDescription:
      "Live PKR rates from 15+ providers. JazzCash, Easypaisa, and bank deposit options compared. Find the cheapest way to send money to Pakistan.",
    keywords:
      "send money to Pakistan, cheapest way to send money to Pakistan, cheap money transfer to Pakistan, best way to send money to Pakistan, money transfer Pakistan, PKR exchange rate, JazzCash transfer, Easypaisa transfer",
  },
  "send-money-to-india": {
    title: "Cheapest Way to Send Money to India (2026) — Compare INR Rates",
    description:
      "Compare today's INR quotes from 15+ providers side by side: rupees delivered, fees and speed for UPI, IMPS and bank deposit. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to India — Who Gives the Most INR?",
    ogDescription:
      "Live INR rates from 15+ providers. UPI and IMPS instant delivery. Find the cheapest way to send money to India today.",
    keywords:
      "send money to India, cheapest way to send money to India, fastest way to send money to India, best way to send money to India, money transfer India, INR exchange rate, UPI transfer, IMPS delivery",
  },
  "send-money-to-philippines": {
    title: "Cheapest Way to Send Money to the Philippines (2026) — GCash & Bank",
    description:
      "Compare today's PHP quotes from 10+ providers side by side: pesos delivered, fees and speed for GCash, bank deposit and cash pickup. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Philippines — Who's Cheapest Right Now?",
    ogDescription:
      "Live PHP rates from 10+ providers. GCash delivery in minutes. Find the cheapest way to send money to the Philippines.",
    keywords:
      "send money to Philippines, cheapest way to send money to Philippines, best ways to send money to Philippines, money transfer Philippines, PHP exchange rate, GCash transfer, cash pickup Philippines",
  },
  "send-money-to-nigeria": {
    title: "Cheapest Way to Send Money to Nigeria (2026) — NGN Rates Compared",
    description:
      "Compare the cheapest ways to send money to Nigeria. Live NGN rates vary 10%+ between providers — Lemfi, Wise, WorldRemit, Remitly compared. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Nigeria — Who Gives the Most Naira?",
    ogDescription:
      "NGN rates vary 10%+ between providers. Compare live rates from 10+ providers. Find the cheapest way to send money to Nigeria.",
    keywords:
      "send money to Nigeria, cheapest way to send money to Nigeria, best money transfer to Nigeria, money transfer Nigeria, NGN exchange rate, naira rate, Lemfi Nigeria",
  },
  "send-money-to-mexico": {
    title: "Cheapest Way to Send Money to Mexico (2026) — SPEI & Cash Pickup",
    description:
      "Compare the cheapest online money transfers to Mexico. Live MXN rates from 15+ providers — SPEI instant delivery, OXXO cash pickup. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Mexico — Who's Cheapest Right Now?",
    ogDescription:
      "Live MXN rates from 15+ providers. SPEI instant deposits and OXXO cash pickup. Find the cheapest way to send money to Mexico.",
    keywords:
      "cheapest online money transfer to Mexico, cheapest way to send money to Mexico, best way to send money to Mexico, send money to Mexico, money transfer Mexico, MXN exchange rate, SPEI transfer, OXXO cash pickup",
  },
  "send-money-to-kenya": {
    title: "Cheapest Way to Send Money to Kenya (2026) — M-Pesa & Bank",
    description:
      "Compare the cheapest ways to send money to Kenya. Live KES rates from 10+ providers — direct M-Pesa delivery in minutes. Sendwave offers zero fees.",
    ogTitle: "Send Money to Kenya — Who Gives the Best KES Rate?",
    ogDescription:
      "Live KES rates from 10+ providers. M-Pesa delivery in minutes. Find the cheapest way to send money to Kenya.",
    keywords:
      "send money to Kenya, cheapest way to send money to Kenya, how to send money to Kenya, best way to send money to Kenya, money transfer Kenya, KES exchange rate, M-Pesa transfer, Sendwave Kenya",
  },
  "send-money-to-romania": {
    title: "Cheapest Way to Send Money to Romania (2026) — SEPA, EUR & RON Rates",
    description:
      "Compare the cheapest ways to send money to Romania. SEPA instant transfers available. EUR and RON rates from 10+ providers — quotes collected every 6 hrs.",
    ogTitle: "Send Money to Romania — SEPA Instant Available",
    ogDescription:
      "SEPA instant transfers to Romania. Compare EUR and RON rates from 10+ providers. Find the cheapest and fastest way to send.",
    keywords:
      "send money to Romania, cheapest way to send money to Romania, best way to send money to Romania, fastest way to send money to Romania, money transfer Romania, RON exchange rate, SEPA transfer Romania",
  },
  "send-money-to-colombia": {
    title: "Cheapest Way to Send Money to Colombia (2026) — COP Rates Compared",
    description:
      "Compare the cheapest ways to send money to Colombia. Live COP rates from 10+ providers — bank deposit, Nequi, and cash pickup options. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Colombia — Who Gives the Most COP?",
    ogDescription:
      "Live COP rates from 10+ providers. Bank deposit and cash pickup. Find the cheapest way to send money to Colombia.",
    keywords:
      "send money to Colombia, cheapest way to send money to Colombia, best way to send money to Colombia, best company to send money to Colombia, money transfer Colombia, COP exchange rate",
  },
  "send-money-to-poland": {
    title: "Cheapest Way to Send Money to Poland (2026) — SEPA & PLN Rates",
    description:
      "Compare the cheapest ways to send money to Poland. SEPA instant transfers and PLN rates compared, with the fee and exchange-rate margin in one figure. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Poland — SEPA Instant Available",
    ogDescription:
      "SEPA instant transfers to Poland. Compare PLN rates from 10+ providers. Find the cheapest way to send money to Poland.",
    keywords:
      "send money to Poland, cheap money transfer to Poland, cheapest way to send money to Poland, best way to send money to Poland, money transfer Poland, PLN exchange rate, SEPA transfer Poland",
  },
  "send-money-to-south-africa": {
    title: "Cheapest Way to Send Money to South Africa (2026) — ZAR Rates Compared",
    description:
      "Compare the cheapest ways to send money to South Africa. Live ZAR rates from 10+ providers — FNB, Capitec, Standard Bank deposit & eWallet options.",
    ogTitle: "Send Money to South Africa — Who Gives the Best ZAR Rate?",
    ogDescription:
      "Live ZAR rates from 10+ providers. FNB eWallet and bank deposit options. Find the cheapest way to send money to South Africa.",
    keywords:
      "send money to South Africa, cheapest way to send money to South Africa, best way to transfer money to South Africa, money transfer South Africa, ZAR exchange rate, FNB eWallet",
  },
  "send-money-to-peru": {
    title: "Cheapest Way to Send Money to Peru (2026) — PEN Rates Compared",
    description:
      "Compare the cheapest ways to send money to Peru. Live PEN rates from 10+ providers — bank deposit to BCP, Interbank, BBVA. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Peru — Who Gives the Most Soles?",
    ogDescription:
      "Live PEN rates from 10+ providers. Bank deposit to Peruvian banks. Find the cheapest way to send money to Peru.",
    keywords:
      "send money to Peru, cheapest way to send money to Peru, best way to send money to Peru, best money transfer services to Peru, money transfer Peru, PEN exchange rate",
  },
  "send-money-to-vietnam": {
    title: "Cheapest Way to Send Money to Vietnam (2026) — VND Rates Compared",
    description:
      "Compare the cheapest ways to send money to Vietnam. Live VND rates from 10+ providers — Vietcombank, BIDV, Agribank delivery. Quotes collected every 6 hrs.",
    ogTitle: "Send Money to Vietnam — Who Gives the Best VND Rate?",
    ogDescription:
      "Live VND rates from 10+ providers. Bank deposit to Vietcombank, BIDV. Find the cheapest way to send money to Vietnam.",
    keywords:
      "send money to Vietnam, best way to send money to Vietnam, cheapest way to send money to Vietnam, money transfer Vietnam, VND exchange rate, Vietcombank transfer",
  },
  "send-money-to-bangladesh": {
    title: "Cheapest Way to Send Money to Bangladesh (2026) — bKash & Bank",
    description:
      "Compare the cheapest ways to send money to Bangladesh. Live BDT rates — direct bKash delivery in minutes. Recipients get 2.5% government bonus.",
    ogTitle: "Send Money to Bangladesh — bKash in Minutes",
    ogDescription:
      "Live BDT rates from 10+ providers. bKash delivery in minutes. Recipients earn Bangladesh's 2.5% remittance incentive.",
    keywords:
      "send money to Bangladesh, cheapest way to send money to Bangladesh, cheap money transfer to Bangladesh, best rate to send money to Bangladesh, money transfer Bangladesh, BDT exchange rate, bKash transfer",
  },
  // --- Specific corridor overrides for pages ranking on page 1-2 ---
  "italy-to-peru": {
    title: "Best Money Transfer Italy to Peru (2026) — EUR→PEN Rates Compared",
    description:
      "Compare the best money transfer services from Italy to Peru. Live EUR to PEN rates from 10+ providers — bank deposit to BCP, Interbank, BBVA. Quotes collected every 6 hrs.",
    ogTitle: "Italy→Peru: Who Gives the Best EUR→PEN Rate?",
    ogDescription:
      "Compare EUR to PEN rates from 10+ providers. Find the cheapest way to send money from Italy to Peru.",
    keywords:
      "best money transfer Italy to Peru, send money Italy to Peru, best way to send money from Italy to Peru, EUR to PEN, money transfer Italy Peru, cheapest way to send money to Peru from Italy",
  },
  "spain-to-brazil": {
    title: "Cheapest Way to Send Money Spain to Brazil (2026) — EUR→BRL via PIX",
    description:
      "Compare the cheapest ways to send money from Spain to Brazil. EUR to BRL rates from 10+ providers — PIX instant delivery. Quotes collected every 6 hrs.",
    ogTitle: "Spain→Brazil: Who Gives the Best EUR→BRL Rate?",
    ogDescription:
      "Compare EUR to BRL rates. PIX instant delivery to Brazilian banks. Find the cheapest way to send money from Spain to Brazil.",
    keywords:
      "cheapest way to send money from Spain to Brazil, send money Spain to Brazil, EUR to BRL, money transfer Spain Brazil, PIX transfer from Spain",
  },
  "sweden-to-romania": {
    title: "Cheapest Way to Send Money Sweden to Romania (2026) — SEK→RON Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Romania. SEK to RON rates from 10+ providers — SEPA instant delivery available. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Romania: Who Gives the Best SEK→RON Rate?",
    ogDescription:
      "Compare SEK to RON rates from 10+ providers. SEPA instant delivery. Find the cheapest way to send money from Sweden to Romania.",
    keywords:
      "send money Sweden to Romania, bästa sättet att skicka pengar till rumänien, SEK to RON, cheapest way to send money Sweden Romania, SEPA transfer Romania",
  },
  "sweden-to-morocco": {
    title: "Cheapest Way to Send Money Sweden to Morocco (2026) — SEK→MAD Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Morocco. SEK to MAD rates from 10+ providers — bank deposit and cash pickup. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Morocco: Who Gives the Best SEK→MAD Rate?",
    ogDescription:
      "Compare SEK to MAD rates. Find the cheapest way to send money from Sweden to Morocco with bank or cash pickup delivery.",
    keywords:
      "send money Sweden to Morocco, bästa sättet att skicka pengar till marocko, SEK to MAD, cheapest way to send money Sweden Morocco",
  },
  "usa-to-poland": {
    title: "Cheapest Way to Send Money USA to Poland (2026) — USD→PLN Rates",
    description:
      "Compare the cheapest ways to send money from USA to Poland. USD to PLN rates from 10+ providers — SEPA delivery in 1 day. Quotes collected every 6 hrs.",
    ogTitle: "USA→Poland: Who Gives the Best USD→PLN Rate?",
    ogDescription:
      "Compare USD to PLN rates from 10+ providers. SEPA delivery. Find the cheapest way to send money from USA to Poland.",
    keywords:
      "send money USA to Poland, cheap money transfer to Poland, USD to PLN, cheapest way to send money to Poland from USA, money transfer Poland",
  },
  "usa-to-romania": {
    title: "Cheapest Way to Send Money USA to Romania (2026) — USD→RON Rates",
    description:
      "Compare the cheapest ways to send money from USA to Romania. USD to RON rates — SEPA delivery, EUR or RON options. Quotes collected every 6 hrs.",
    ogTitle: "USA→Romania: Who Gives the Best USD→RON Rate?",
    ogDescription:
      "Compare USD to RON rates. SEPA delivery to Romanian banks. Find the cheapest and fastest way to send money from USA to Romania.",
    keywords:
      "send money USA to Romania, fastest way to send money to Romania, USD to RON, cheapest way to send money to Romania from USA, SEPA transfer Romania",
  },
  "sweden-to-colombia": {
    title: "Cheapest Way to Send Money Sweden to Colombia (2026) — SEK→COP Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Colombia. SEK to COP rates from 10+ providers — bank deposit and cash pickup. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Colombia: Who Gives the Best SEK→COP Rate?",
    ogDescription:
      "Compare SEK to COP rates. Find the cheapest way to send money from Sweden to Colombia.",
    keywords:
      "send money Sweden to Colombia, bästa sättet att skicka pengar till colombia, SEK to COP, cheapest way to send money Sweden Colombia",
  },
  "sweden-to-brazil": {
    title: "Cheapest Way to Send Money Sweden to Brazil (2026) — SEK→BRL Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Brazil. SEK to BRL rates from 10+ providers — PIX instant delivery. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Brazil: Who Gives the Best SEK→BRL Rate?",
    ogDescription:
      "Compare SEK to BRL rates. PIX instant delivery. Find the cheapest way to send money from Sweden to Brazil.",
    keywords:
      "send money Sweden to Brazil, bästa sättet att skicka pengar till brasilien, SEK to BRL, cheapest way to send money Sweden Brazil, PIX transfer",
  },
  "sweden-to-mexico": {
    title: "Cheapest Way to Send Money Sweden to Mexico (2026) — SEK→MXN Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Mexico. SEK to MXN rates from 10+ providers — SPEI instant delivery + Oxxo cash pickup. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Mexico: Who Gives the Best SEK→MXN Rate?",
    ogDescription:
      "Compare SEK to MXN rates. SPEI instant delivery to Mexican banks, Oxxo cash pickup. Find the cheapest way to send money from Sweden to Mexico.",
    keywords:
      "send money Sweden to Mexico, bästa sättet att skicka pengar till mexiko, SEK to MXN, cheapest way to send money Sweden Mexico, SPEI transfer Mexico",
  },
  "sweden-to-philippines": {
    title: "Cheapest Way to Send Money Sweden to Philippines (2026) — SEK→PHP Rates",
    description:
      "Compare the cheapest ways to send money from Sweden to Philippines. SEK to PHP rates from 10+ providers — GCash, Maya wallet + bank deposit. Quotes collected every 6 hrs.",
    ogTitle: "Sweden→Philippines: Who Gives the Best SEK→PHP Rate?",
    ogDescription:
      "Compare SEK to PHP rates. GCash and Maya delivery + bank deposit. Find the cheapest way to send money from Sweden to the Philippines.",
    keywords:
      "send money Sweden to Philippines, bästa sättet att skicka pengar till filippinerna, SEK to PHP, cheapest way to send money Sweden Philippines, GCash from Sweden",
  },
};

/**
 * Replace a hand-typed "15+ providers" claim with the number of providers
 * actually quoting this corridor at build time.
 *
 * The overrides above were written by hand and have drifted from the data:
 * a 2026-09-19 check found send-money-to-romania claiming "10+" against 5 live
 * providers, -peru "10+" against 8, -poland and usa-to-poland "10+" against 9,
 * and send-money-to-morocco "10+" against 7. 151 of the 191 rendering corridors
 * hold fewer than 15 providers, so the "15+" phrasing cannot be globally true
 * whatever it says.
 *
 * Resolving here rather than correcting the strings is the point: provider
 * coverage moves with every 6-hourly scrape, so any number typed into a literal
 * is wrong again within a day. This is the same rule the prose already follows —
 * never hand-type a figure the dataset knows.
 *
 * Below two providers there is no comparison to claim, so the clause is dropped
 * rather than rendered as "from 1 providers".
 */
function resolveProviderClaim(text: string, count: number): string {
  if (count < 2) {
    // No comparison to claim — drop the clause rather than say "1 providers".
    return text
      .replace(/\s*(?:from\s+)?&?\s*\b\d+\+\s+providers\b/gi, "")
      .replace(/\s{2,}/g, " ")
      .replace(/\s+([.,])/g, "$1")
      .trim();
  }
  return (
    text
      // "from Wise, Remitly, ACE & 10+ providers" — here the count is the TOTAL,
      // which includes the names already listed, so "& 14 providers" would read
      // as fourteen *more* than the three named.
      .replace(/\s*&\s*\b\d+\+\s+providers\b/gi, ` — ${count} compared`)
      .replace(/\b\d+\+(\s+providers\b)/gi, `${count}$1`)
  );
}

/**
 * The same rule as resolveProviderClaim, for `<title>` and `og:title`.
 *
 * Titles need their own handler because the claim sits inside a clause rather
 * than a sentence: "Cheapest GBP to GTQ Rates — Compare 15+ Providers (2026)".
 * Deleting just the number and the word leaves "— Compare (2026)" dangling, so
 * below two providers the whole clause goes.
 *
 * This existed only for descriptions until 2026-09-20, which is how three
 * ranking corridors shipped a title reading "Compare 15+ Providers" while the
 * very same response carried a description with the clause already stripped
 * for having fewer than two. A page contradicting itself in one response is
 * worse than either version alone.
 *
 * Moved to src/lib/corridor-title-claims.ts (2026-10-08) when "Cheapest" and
 * "Best" became conditional on MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE (3) priced
 * providers rather than 2 — round-3 brief §4.3, /send-money/aud-to-bdt — so
 * check:claims --built can enforce the same threshold.
 */

/** "from the United States to the Philippines", not "from United States". Same list as last-search.ts. */
const TAKES_THE = /^(United |Philippines$|Netherlands$|Bahamas$|Gambia$|Maldives$|Comoros$|Dominican Republic$|Czech Republic$|Central African Republic$|Marshall Islands$|Solomon Islands$|Cayman Islands$)/;
const withThe = (name: string) => (TAKES_THE.test(name) ? `the ${name}` : name);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { corridor: slug, locale } = await params;
  const t = await getTranslations({ locale, namespace: "corridor" });
  const corridor = getCorridor(slug);
  // Unknown slug — emit a self-canonical + noindex rather than returning empty
  // metadata (which falls through to the layout's homepage canonical, leaving
  // a soft-404 page that claims the homepage as canonical).
  if (!corridor) {
    return {
      alternates: getAlternates(`send-money/${slug}`, locale),
      robots: { index: false, follow: false },
    };
  }

  // Tier 3 corridors still emit a self-canonical + noindex (was: returned empty
  // metadata, which inherited the layout's homepage canonical — soft 404 risk).
  //
  // The RANKING_CORRIDOR_SLUGS carve-out has to be honoured here, not just in
  // shouldNoindex(): this early return fired first, so three corridors rescued
  // on Sep 1 for ranking at positions 3.0-8.8 were listed in the sitemap (which
  // does consult shouldNoindex) while serving `noindex` to the crawler that
  // arrived. Semrush's Sep 2 audit surfaced them as pages blocked from crawling.
  // shouldNoindex is the single source of truth for this decision.
  if (
    getCorridorTier(slug, corridor.fromCurrency, corridor.toCurrency, corridor.isCountryPage) === 3 &&
    shouldNoindex(slug, corridor.fromCurrency, corridor.toCurrency, corridor.isCountryPage) &&
    // 2026-09-24: a corridor the round-2 freelance brief opened falls through
    // to the full metadata, whose robotsFor() admits it.
    !(locale === "en" && bingIndexable(`/send-money/${slug}`))
  ) {
    return {
      alternates: getAlternates(`send-money/${slug}`, locale),
      robots: { index: false, follow: true },
    };
  }

  const override = locale === "en" ? corridorSeoOverrides[slug] : undefined;
  const isCurr = corridor.isCurrencyCorridor;

  const isCountryPg = corridor.isCountryPage;
  const year = new Date().getFullYear();
  const tplParams = {
    from: corridor.fromCurrency,
    to: corridor.toCurrency,
    fromCountry: corridor.fromCountry,
    toCountry: corridor.toCountry,
    toCurrency: corridor.toCurrency,
    year,
  };
  const variant = isCurr ? "Currency" : isCountryPg ? "Country" : "Corridor";

  // Degradation ladder rather than one template: long country names pushed the
  // full pattern past 70 chars on 27 corridors ("Cheapest Way to Send Money
  // United Kingdom to New Zealand — GBP→NZD (2026)" = 73), so search engines
  // truncated the currency pair the title existed to carry. fitTitle keeps the
  // richest variant that actually renders, including hand-written overrides.
  // Provider count for this corridor, measured not asserted — see
  // resolveProviderClaim above. Computed BEFORE the title, because the title
  // carries the same claim and must be resolved against the same number.
  // Counted exactly as the page counts it — the comparable estimates at the
  // page's own sample amount. Counting every provider with any quote on the
  // pair let /send-money/japan-to-ecuador say "Cheapest" in its title over a
  // body that holds one estimate (round-2 brief §2.1).
  const liveProviderCount = corridorComparisonSummary(
    generateQuotes(corridor.sampleAmount, corridor.fromCurrency, corridor.toCurrency),
    corridor.sampleAmount,
    corridor.fromCurrency,
    corridor.toCurrency,
    getProviderName,
  ).compared.length;

  // Resolve each candidate first, then fit: the resolved string is what ships,
  // so the 70-character cap has to be applied to that rather than to the
  // template it came from.
  const title = fitTitle(
    [
      override?.title,
      t(`fallbackTitle${variant}`, tplParams),
      variant === "Corridor"
        ? t("fallbackTitleCorridorShort", tplParams)
        : variant === "Country"
          ? t("fallbackTitleCountryShort", tplParams)
          : undefined,
      variant === "Corridor" ? t("fallbackTitleCorridorMin", tplParams) : undefined,
    ].map((c) => resolveProviderClaimInTitle(c, liveProviderCount)),
  );
  // seoDescription caps the hand-written overrides too — one of them
  // (singapore-to-philippines) ran to 177 characters.

  const description = seoDescription(
    resolveProviderClaim(
      override?.description ?? t(`fallbackDescription${variant}`, tplParams),
      liveProviderCount,
    ),
  );
  const ogTitle =
    resolveProviderClaimInTitle(
      override?.ogTitle ?? t(`fallbackOgTitle${variant}`, tplParams),
      liveProviderCount,
    ) ?? "";
  const ogDescription = override?.ogDescription
    ? resolveProviderClaim(override.ogDescription, liveProviderCount)
    : description;
  const keywords = override?.keywords ?? t(`fallbackKeywords${variant}`, tplParams);

  return {
    title,
    description,
    keywords,
    openGraph: {
      title: ogTitle,
      description: ogDescription,
      type: "website",
      images: DEFAULT_OG_IMAGES,
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
    },
    alternates: getAlternates(`send-money/${slug}`, locale),
    // 2026-09-20: indexability is measured, not assumed — robotsFor()
    // consults the duplication-derived allowlist. See
    // scripts/build-indexable-routes.ts.
    robots: robotsFor(`/send-money/${slug}`),
  };
}

// ── Helpers ──

/**
 * An indicative quote (a broker's estimate at a fixed markup off mid-market,
 * buildIndicativeQuotes in quotes-engine.ts) is appended after the ranked rows
 * and can print a larger payout than the rows above it: /send-money/uk-to-india
 * listed Regency FX as #32 at ₹126,866 under Santander's ₹120,602. Unlabelled,
 * that reads as a broken sort. It is not ranked, so it shows no rank number and
 * says so; check:corridor-sort excludes these rows by their data-indicative.
 */
function IndicativeRowNote({ quote }: { quote: Parameters<typeof unrankedLabel>[0] }) {
  return (
    <p className="text-2xs text-[var(--color-on-surface-variant)] mt-0.5">
      {quote.unranked ? `${unrankedLabel(quote)} · not ranked` : "Indicative estimate · not ranked"}
    </p>
  );
}

function getCurrencySymbol(code: string): string {
  return currencies.find((c) => c.code === code)?.symbol || code;
}

const countryToSwiftSlug: Record<string, string> = {
  "India": "india", "Pakistan": "pakistan", "Bangladesh": "bangladesh",
  "Philippines": "philippines", "Nigeria": "nigeria", "Kenya": "kenya",
  "Ghana": "ghana", "Nepal": "nepal", "Sri Lanka": "sri-lanka",
  "Mexico": "mexico", "Brazil": "brazil", "Colombia": "colombia",
  "Peru": "peru", "United States": "united-states", "United Kingdom": "united-kingdom",
  "Canada": "canada", "Australia": "australia", "New Zealand": "new-zealand",
  "Singapore": "singapore", "UAE": "united-arab-emirates", "Germany": "germany",
  "France": "france", "Japan": "japan", "South Korea": "south-korea",
  "Thailand": "thailand", "Indonesia": "indonesia", "Malaysia": "malaysia",
  "Egypt": "egypt", "Morocco": "morocco", "Turkey": "turkiye",
  "South Africa": "south-africa", "China": "china", "Hong Kong": "hong-kong",
};

const countryToIbanSlug: Record<string, string> = {
  "United Kingdom": "uk", "Germany": "germany", "France": "france",
  "Netherlands": "netherlands", "Spain": "spain", "Italy": "italy",
  "Belgium": "belgium", "Austria": "austria", "Ireland": "ireland",
  "Portugal": "portugal", "Sweden": "sweden", "Denmark": "denmark",
  "Norway": "norway", "Switzerland": "switzerland", "Poland": "poland",
  "Pakistan": "pakistan", "Turkey": "turkey", "Romania": "romania",
  "Hungary": "hungary", "Croatia": "croatia", "Greece": "greece",
  "UAE": "united-arab-emirates", "Saudi Arabia": "saudi-arabia",
  "Egypt": "egypt", "Jordan": "jordan", "Brazil": "brazil",
  "Georgia": "georgia", "Ukraine": "ukraine", "Israel": "israel",
};

function swiftSlugForCountry(country: string): string | undefined {
  return countryToSwiftSlug[country];
}

function ibanSlugForCountry(country: string): string | undefined {
  return countryToIbanSlug[country];
}

// Map destination country → /guides/<slug> for the country-wide guide.
// Only includes destinations that have a real published guide in src/data.
const countryToGuideSlug: Record<string, { slug: string; label: string }> = {
  "India": { slug: "send-money-to-india-guide", label: "Best ways to send money to India" },
  "Pakistan": { slug: "send-money-to-pakistan-guide", label: "Best ways to send money to Pakistan" },
  "Philippines": { slug: "send-money-to-philippines-guide", label: "Best ways to send money to the Philippines" },
  "Mexico": { slug: "send-money-to-mexico-guide", label: "Cheapest way to send money to Mexico" },
  "Nigeria": { slug: "send-money-to-nigeria-guide", label: "Best ways to send money to Nigeria" },
  "Bangladesh": { slug: "send-money-to-bangladesh-guide", label: "Best ways to send money to Bangladesh" },
  "Brazil": { slug: "send-money-to-brazil-guide", label: "Send money to Brazil — PIX, IOF, real cost" },
  "China": { slug: "send-money-to-china-guide", label: "How to send money to China — Alipay, WeChat, capital controls" },
  "Colombia": { slug: "send-money-to-colombia-guide", label: "Cheapest way to send money to Colombia" },
  "Egypt": { slug: "send-money-to-egypt-guide", label: "Send money to Egypt — USD to EGP, providers compared" },
  "Ethiopia": { slug: "send-money-to-ethiopia-guide", label: "Cheapest way to send money to Ethiopia" },
  "Jamaica": { slug: "send-money-to-jamaica-guide", label: "Cheapest way to send money to Jamaica" },
  "Kenya": { slug: "send-money-to-kenya-guide", label: "Cheapest way to send money to Kenya — M-Pesa & banks" },
  "Morocco": { slug: "send-money-to-morocco-guide", label: "Cheapest way to send money to Morocco" },
  "Nepal": { slug: "send-money-to-nepal-guide", label: "Cheapest way to send money to Nepal" },
  "Poland": { slug: "send-money-to-poland-guide", label: "Cheapest way to send money to Poland — SEPA, PLN" },
  "Romania": { slug: "send-money-to-romania-guide", label: "Cheapest way to send money to Romania" },
  "South Africa": { slug: "send-money-to-south-africa-guide", label: "Cheapest way to send money to South Africa" },
  "South Korea": { slug: "send-money-to-south-korea-guide", label: "Cheapest way to send money to South Korea" },
  "Spain": { slug: "send-money-to-spain-guide", label: "Cheapest way to send money to Spain" },
  "Sri Lanka": { slug: "send-money-to-sri-lanka-guide", label: "Send money to Sri Lanka — cheapest ways" },
  "Turkey": { slug: "send-money-to-turkey-guide", label: "Send money to Turkey — EUR/USD/GBP to TRY" },
  "United Kingdom": { slug: "send-money-to-uk-guide", label: "Cheapest way to send money to the UK" },
  "Vietnam": { slug: "send-money-to-vietnam-guide", label: "Send money to Vietnam — cheapest ways" },
  "Australia": { slug: "send-money-to-australia-guide", label: "Cheapest way to send money to Australia" },
};

// Corridor-specific guides — when one exists for the exact from→to pair, it's a
// stronger ranking signal than the country-wide guide. Map by fromCountry+toCountry.
const corridorSpecificGuide: Record<string, { slug: string; label: string }> = {
  "USA|India": { slug: "send-money-to-india-from-usa-guide", label: "USA to India: complete guide (IFSC, rules, providers)" },
  "UK|India": { slug: "send-money-uk-to-india-guide", label: "UK to India: complete guide" },
  "Canada|India": { slug: "send-money-canada-to-india-guide", label: "Canada to India: complete guide" },
  "UAE|India": { slug: "send-money-uae-to-india-guide", label: "UAE to India (AED to INR): complete guide" },
  "UK|Bangladesh": { slug: "send-money-uk-to-bangladesh-guide", label: "UK to Bangladesh: complete guide" },
  "UK|Nigeria": { slug: "send-money-uk-to-nigeria-guide", label: "UK to Nigeria: complete guide (CBN naira-only rule)" },
  "UAE|Pakistan": { slug: "send-money-uae-to-pakistan-guide", label: "UAE to Pakistan: RAAST, JazzCash, RDA & 15 providers" },
  "USA|Kenya": { slug: "send-money-to-kenya-from-usa-guide", label: "USA to Kenya: 6 cheapest options" },
};

// corridors.ts spells the sending country out ("United States"), the guide map
// above abbreviates it ("USA"), so every USA and UK key silently missed and the
// corridor fell through to the country-wide guide. That stranded five submitted,
// indexable guides — the ones sitemap-allowlists.ts annotates "top stranded" —
// with no link from the corridor they were written for. Normalise before keying.
const guideCountryAlias: Record<string, string> = {
  "United States": "USA",
  "United Kingdom": "UK",
  "United Arab Emirates": "UAE",
};

/**
 * Returns the single best guide link for a corridor, preferring the
 * corridor-specific guide when one exists. This avoids cannibalization
 * between corridor pages and generic country guides — Google sees one
 * clear parent guide per corridor instead of two competing links.
 */
function getBestGuideLink(
  fromCountry: string,
  toCountry: string,
): { href: string; label: string } | null {
  const from = guideCountryAlias[fromCountry] ?? fromCountry;
  const specific = corridorSpecificGuide[`${from}|${toCountry}`];
  if (specific) return { href: `/guides/${specific.slug}`, label: specific.label };
  const country = countryToGuideSlug[toCountry];
  if (country) return { href: `/guides/${country.slug}`, label: country.label };
  return null;
}

// ── Page ──

export default async function CorridorPage({ params }: Props) {
  const { corridor: slug, locale } = await params;
  setRequestLocale(locale);
  setLinkSource(`/send-money/${slug}`); // Bing-only pages may link each other (link-eligibility.ts)
  const t = await getTranslations({ locale, namespace: "corridor" });
  const tSendMoney = await getTranslations({ locale, namespace: "sendMoney" });
  const corridor = getCorridor(slug);
  if (!corridor) notFound();

  const { fromCurrency, toCurrency, sampleAmount, isCurrencyCorridor, isCountryPage } = corridor;
  const quotes = generateQuotes(sampleAmount, fromCurrency, toCurrency);
  // The main list also shows rate-only rows (a rate with no published fee,
  // NALA's feed), unranked, after every other row's kind. Only that list:
  // counts, prose, structured data and the example tables read `quotes`.
  const listQuotes = generateQuotes(sampleAmount, fromCurrency, toCurrency, undefined, { rateOnly: true });
  // Rows the 0.10% materiality band placed directly above a larger payout. The
  // order is measured and disclosed, but on large-denomination corridors the
  // two figures print side by side and it reads as a sort bug — so the row says
  // why. See tiedAboveLargerPayout.
  const tiedMarks = tiedAboveLargerPayout(quotes);
  const collapsedRows = collapsedProviders(listQuotes.map((q) => q.providerSlug));

  // Soft-404 guard. A corridor with zero provider quotes has no comparison table
  // to show — editorial prose alone is exactly the thin shell Google flags as a
  // soft 404 (562 such pages in the 2026-06-25 audit). So: zero quotes → 404.
  //
  // EXCEPTION: pages we deliberately keep indexed (head-terms + sitemap-allowlisted
  // earners) may hit a transient empty-quote window between scrapes; 404ing them
  // would yo-yo a page we're actively trying to get indexed. Those keep rendering
  // the existing "no quotes available yet" empty state.
  const isProtectedCorridor =
    HEAD_CORRIDOR_SLUGS.has(slug) ||
    SITEMAP_CORRIDOR_SLUGS.has(slug) ||
    // Ranking corridors are Tier 3 (0-1 quotes) by definition, so without this
    // they would hit the soft-404 guard below and 404 the very pages the
    // Sep 1 rescue exists to keep alive.
    RANKING_CORRIDOR_SLUGS.has(slug);
  if (quotes.length === 0 && !isProtectedCorridor) {
    notFound();
  }
  const midRate = getExchangeRate(fromCurrency, toCurrency);
  const sendSymbol = getCurrencySymbol(fromCurrency);
  const receiveSymbol = getCurrencySymbol(toCurrency);
  // Real per-corridor rate history (best/worst rate, provider, date, over the
  // full tracked window) — genuinely different content per currency pair, not
  // shared boilerplate. Resolve eagerly and drop it if the token didn't
  // resolve (the ~84 thin corridors below rate-history.ts's 30-day minimum) —
  // a raw unresolved {{RATE_STORY}} literal must never reach the page.
  const rateStoryResolved = renderDataTokens(`{{RATE_STORY:${fromCurrency}:${toCurrency}}}`);
  const rateStory = rateStoryResolved.includes("{{") ? null : rateStoryResolved;

  // Display labels: currency corridors use "USD to INR" style, country corridors use "United States to India"
  const headingFrom = isCurrencyCorridor ? fromCurrency : corridor.fromCountry;
  const headingTo = isCurrencyCorridor ? toCurrency : corridor.toCountry;
  // Destination hubs (/send-money/send-money-to-jordan) have no origin, and
  // "from {headingFrom} to {headingTo}" rendered "from  to Jordan".
  const routeFromTo = headingFrom ? `from ${headingFrom} to ${headingTo}` : `to ${headingTo}`;
  const routeLabel = headingFrom ? `${headingFrom} to ${headingTo}` : `transfers to ${headingTo}`;
  const headingPrefix = isCountryPage ? "Send money to" : isCurrencyCorridor ? "Convert" : "Send money from";
  // The H1 names this page's query — comparing providers' quotes — so it no
  // longer reads like the destination guide beside it ("How to Send Money to
  // India: …"). QA 2026-10-09, item 9: no two eligible pages on one query.
  const headingSuffix = isCurrencyCorridor
    ? null
    : isCountryPage
    ? `Compare ${toCurrency} rates by provider`
    : `Compare ${fromCurrency} → ${toCurrency} rates by provider`;

  const comparison = corridorComparisonSummary(quotes, sampleAmount, fromCurrency, toCurrency, getProviderName);
  // Fewer than two comparable offers: nothing to compare, so the sections
  // whose job is comparing ("best provider for…", amount examples, speed and
  // payment-method breakdowns) print a one-row template instead. They are
  // hidden, and the round-2 brief's threshold rule (§2.1) is honoured in copy.
  const thin = comparison.compared.length < 2;
  const { best, lowest: worst, difference: savings } = comparison;
  const corridorEditorial = getCorridorEditorial(slug);
  // The destination country page that canonically owns this country's receiving
  // rules. Regulator, inbound limits and receiving banks do not change with the
  // sending country, so they were byte-identical across every route into a
  // destination — /send-money/usa-to-china and /send-money/uk-to-china shared
  // 59 of 108 sentences, and usa-to-china carried 4,600 words of which 29
  // appeared nowhere else on the site. The facts stay authoritative on the
  // country page; the sender-variant pages summarise and link to it. Only set
  // when this page is itself a route INTO that country, never on the country
  // page itself (which would link to itself) or on currency-pair pages (which
  // have no single destination country).
  const destinationHubSlug =
    !corridor.isCountryPage && !isCurrencyCorridor
      ? allCorridors.find(
          (c) => c.isCountryPage && c.toCountry === corridor.toCountry && c.slug !== slug && corridorPageRenders(c.slug),
        )?.slug
      : undefined;

  // Country pages borrow the US sender's currency pair, so where a US route
  // into the same country also renders (usa-to-india beside send-money-to-
  // india), the two printed the same USD table, SendScore and 188-day rate
  // log — 2,300+ identical words, measured at 76-85% duplicate by the round-2
  // audit. The brief rules out merging or re-canonicalising them because they
  // answer different queries. So the country page answers its own one: "send
  // money to X" from anywhere. It ranks the best estimate on every sending
  // route we price into the country, and leaves the full USD ranking to the
  // US page. Every row keeps a Send button (provider_clicked is the KPI).
  const usdTwinSlug = isCountryPage
    ? allCorridors.find(
        (c) => !c.isCountryPage && !c.isCurrencyCorridor && c.toCountry === corridor.toCountry &&
          c.fromCurrency === fromCurrency && c.toCurrency === toCurrency && corridorPageRenders(c.slug),
      )?.slug
    : undefined;
  const hubMode = !!usdTwinSlug;
  // One sponsor per page (src/data/sponsorships.ts): decided here, at build,
  // for the hero strip, the card after the list and TapTap's spotlight alike,
  // so the three always agree on which sponsor the page carries.
  const pageSponsor = hubMode ? undefined : routeSponsorship(fromCurrency, toCurrency);
  const sponsorRow = pageSponsor ? qualifyingSponsorRow(quotes, pageSponsor.provider) : undefined;
  const sponsorShown = !!pageSponsor && !!sponsorRow;
  const originRows = (() => {
    if (!hubMode) return [];
    const groups = new Map<string, { from: string; amount: number; routes: { slug: string; country: string }[] }>();
    for (const c of allCorridors) {
      if (c.isCountryPage || c.isCurrencyCorridor || c.toCountry !== corridor.toCountry || !corridorPageRenders(c.slug)) continue;
      const g = groups.get(c.fromCurrency) ?? groups.set(c.fromCurrency, { from: c.fromCurrency, amount: c.sampleAmount, routes: [] }).get(c.fromCurrency)!;
      g.routes.push({ slug: c.slug, country: c.fromCountry });
    }
    return [...groups.values()].flatMap((g) => {
      const summary = corridorComparisonSummary(generateQuotes(g.amount, g.from, toCurrency), g.amount, g.from, toCurrency, getProviderName);
      if (!summary.best) return [];
      const mid = getExchangeRate(g.from, toCurrency);
      return [{
        ...g,
        best: summary.best,
        count: summary.compared.length,
        spread: summary.difference,
        markupPct: mid > 0 ? Math.max(0, ((mid - summary.best.exchangeRate) / mid) * 100) : null,
        symbol: getCurrencySymbol(g.from),
      }];
    }).sort((a, b) => (a.from === fromCurrency ? -1 : b.from === fromCurrency ? 1 : b.count - a.count));
  })();
  const hubPartnerRow = hubMode
    ? originRows.find((r) => r.from !== fromCurrency && generateQuotes(r.amount, r.from, toCurrency).some((q) => q.providerSlug === "taptap-send"))
    : undefined;
  const hubAnswer = originRows.length
    ? `Where you send from decides the cheapest option to ${corridor.toCountry}. Across the ${originRows.length} sending ${originRows.length === 1 ? "route" : "routes"} we price, the top-ranked estimates right now are ` +
      originRows.slice(0, 4).map((r) =>
        `${getProviderName(r.best.providerSlug)} from ${r.routes[0].country}${r.routes.length > 1 ? " and other " + r.from + " senders" : ""} (${r.best.receiveAmount.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${toCurrency} for ${r.symbol}${r.amount.toLocaleString("en-US")})`,
      ).join("; ") + "."
    : null;

  // Corridors paying out in the same currency from a different sending
  // country — the third cross-link axis, replacing a static global list.
  const payoutSiblings = allCorridors
    .filter(
      (c) =>
        c.toCurrency === toCurrency &&
        c.slug !== slug &&
        c.fromCountry !== corridor.fromCountry &&
        !c.isCurrencyCorridor &&
        !c.isCountryPage &&
        linkableCorridor(c.slug),
    )
    .sort((a, b) => Number(SITEMAP_CORRIDOR_SLUGS.has(b.slug)) - Number(SITEMAP_CORRIDOR_SLUGS.has(a.slug)));

  const editorialNote = corridorEditorialNotes[slug];
  const countryDetails = !isCurrencyCorridor ? getCountryDetails(corridor.toCountry, toCurrency) : null;
  const rateInsight = getRateInsight(fromCurrency, toCurrency);
  // "Who is usually cheapest here" takes "today" from this page's ranking, not
  // from the history's last day: the stored sentence named LemFi as today's
  // best on /send-money/canada-to-nigeria while the list ranked Remitly first
  // (2026-12-18). It names only providers this page lists: suspended InstaReM
  // opened it on 26 corridors (withTodayTop).
  const consistency = rateInsight?.providerConsistency
    ? withTodayTop(
        rateInsight.providerConsistency,
        best?.providerSlug ?? null,
        getProviderName,
        (s) => !HIDDEN_PROVIDER_SLUGS.has(s),
      )
    : null;

  // Build a badge lookup for quick access per provider in the quote table
  const badgeByProvider: Record<string, ProviderBadge> = {};
  if (rateInsight) {
    for (const badge of rateInsight.providerBadges) {
      if (!badgeByProvider[badge.providerSlug]) {
        badgeByProvider[badge.providerSlug] = badge;
      }
    }
  }

  // Group by speed for the delivery section
  const fastProviders = quotes.filter(
    (q) => q.transferSpeed.toLowerCase().includes("minute") || q.transferSpeed.toLowerCase().includes("instant")
  );
  const standardProviders = quotes.filter(
    (q) => !q.transferSpeed.toLowerCase().includes("minute") && !q.transferSpeed.toLowerCase().includes("instant")
  );

  // Measured replacements for the generators' fixed fee and delivery copy
  // (Corridor.generatedNotes / faq.dataAnswer). Every figure here is read from
  // this page's own quotes, so no two corridors print the same sentence. On
  // country hub pages they summarise the sending routes instead, so they do
  // not repeat the US page's USD figures.
  const pct = (n: number) => `${n.toFixed(2)}%`;
  const costSentence = (() => {
    if (hubMode) {
      const rows = originRows.filter((r) => r.markupPct !== null);
      if (rows.length < 2) return null;
      const byMk = [...rows].sort((a, b) => a.markupPct! - b.markupPct!);
      return `The top-ranked estimate on each sending route into ${corridor.toCountry} sits between ${pct(byMk[0].markupPct!)} and ${pct(byMk.at(-1)!.markupPct!)} above the mid-market rate: tightest from ${byMk[0].routes[0].country} (${getProviderName(byMk[0].best.providerSlug)}), widest from ${byMk.at(-1)!.routes[0].country} (${getProviderName(byMk.at(-1)!.best.providerSlug)}).`;
    }
    const priced = comparison.compared;
    if (priced.length < 2) return null;
    const money = (n: number) => `${sendSymbol}${n.toFixed(2)}`;
    const paid = priced.map((q) => q.fee).filter((f) => f > 0).sort((a, b) => a - b);
    const free = priced.length - paid.length;
    let out = `Of the ${priced.length} estimates we hold for ${sendSymbol}${sampleAmount.toLocaleString()} ${fromCurrency} to ${toCurrency}, ` +
      (paid.length === 0 ? "none charges a transfer fee."
        : free === 0 ? `all charge a fee, from ${money(paid[0])} to ${money(paid.at(-1)!)}.`
        : `${free} charge no transfer fee and ${paid.length} charge between ${money(paid[0])} and ${money(paid.at(-1)!)}.`);
    if (midRate > 0) {
      const mk = priced.map((q) => Math.max(0, ((midRate - q.exchangeRate) / midRate) * 100)).sort((a, b) => a - b);
      const med = mk[Math.floor(mk.length / 2)];
      const gap = (sampleAmount * midRate * (mk.at(-1)! - mk[0])) / 100;
      out += ` Their exchange rates sit ${pct(mk[0])} to ${pct(mk.at(-1)!)} above the mid-market rate (median ${pct(med)}), a spread worth ${gap.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${toCurrency} on this amount.`;
    }
    return out;
  })();
  const deliverySentence = (() => {
    if (hubMode) {
      if (!originRows.length) return null;
      return `Top-ranked providers advertise ${originRows.slice(0, 4).map((r) => `${r.best.transferSpeed.toLowerCase()} from ${r.routes[0].country} (${getProviderName(r.best.providerSlug)})`).join(", ")}.`;
    }
    if (thin || !quotes.length) return null;
    const names = (list: typeof quotes) => list.slice(0, 3).map((q) => getProviderName(q.providerSlug)).join(", ");
    return `${fastProviders.length} of the ${quotes.length} providers quoting ${fromCurrency} to ${toCurrency} advertise delivery within minutes${fastProviders.length ? ` (${names(fastProviders)})` : ""}` +
      (standardProviders.length ? `; ${standardProviders.length} quote longer, such as ${getProviderName(standardProviders[0].providerSlug)} at ${standardProviders[0].transferSpeed.toLowerCase()} on ${fromCurrency} to ${toCurrency}.` : ".");
  })();

  // Resolve data tokens in the corridor FAQ answers. Without this a
  // {{SPREAD:…}} token ships literally — it did, on /send-money/canada-to-pakistan.
  const resolvedFaqs = (corridorEditorial?.faqs ?? corridor.faqs).flatMap((faq) => {
    const data = faq.dataAnswer === "cost" ? costSentence : faq.dataAnswer === "delivery" ? deliverySentence : undefined;
    if (faq.dataAnswer && !data) return [];
    const answer = data ?? (faq.answerFromComparison ? `${hubMode && hubAnswer ? hubAnswer : comparison.answer} ${faq.a}`.trim() : faq.a);
    return [{ ...faq, a: renderDataTokens(answer) }];
  });

  const breadcrumbName = isCountryPage ? `Send Money to ${corridor.toCountry}` : `${corridor.fromCountry} to ${corridor.toCountry}`;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "https://sendmoneycompare.com" },
      { "@type": "ListItem", position: 2, name: "Send Money", item: "https://sendmoneycompare.com/send-money" },
      { "@type": "ListItem", position: 3, name: breadcrumbName, item: `https://sendmoneycompare.com/send-money/${slug}` },
    ],
  };

  const isCurr = corridor.isCurrencyCorridor;
  const isCountryPg = corridor.isCountryPage;
  const pageTitle = isCurr
    ? `${fromCurrency} to ${toCurrency} — Best Exchange Rates & Low Fees`
    : isCountryPg
    ? `Send Money to ${corridor.toCountry} — Best ${toCurrency} Rates & Cheapest Providers`
    : `Send Money from ${corridor.fromCountry} to ${corridor.toCountry} — Best Rates & Lowest Fees`;
  const pageDescription = isCurr
    ? `Compare real-time ${fromCurrency} to ${toCurrency} exchange rates from 15+ providers. Find the cheapest way to convert ${fromCurrency} to ${toCurrency} with the lowest fees.`
    : isCountryPg
    ? `Everything you need to know about sending money to ${corridor.toCountry}. Compare live ${toCurrency} exchange rates, fees, delivery times, recipient requirements, and find the cheapest provider today.`
    : `Compare the best ways to send money from ${corridor.fromCountry} to ${corridor.toCountry} (${fromCurrency} to ${toCurrency}).`;
  const freshness = quoteFreshness(comparison.compared);
  // The page's content date — the same one sitemap.ts submits — not the newest
  // quote (round-4 brief §2.1: 86 corridor pages carried the crawl day, because
  // quotes refresh daily). When the quotes were collected is printed apart.
  const modifiedDate = [CORRIDOR_CONTENT_DATE, corridor.editorialUpdatedAt, countryDetails?.editorialUpdatedAt]
    .filter((date): date is string => !!date).sort().at(-1);
  const webPageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: pageTitle,
    description: pageDescription,
    url: `https://sendmoneycompare.com/send-money/${slug}`,
    ...(modifiedDate ? { dateModified: modifiedDate } : {}),
    isPartOf: { "@type": "WebSite", "@id": "https://sendmoneycompare.com/#website" },
    about: [
      { "@type": "Thing", name: "International Money Transfer" },
      { "@type": "Thing", name: `${fromCurrency} to ${toCurrency} Exchange Rate` },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageSchema) }}
      />
      {/*
        One <article> around the whole corridor body.

        Boilerplate-removal algorithms (trafilatura, Readability and the
        extractors most AI crawlers run) pick a dominant content container and
        discard everything outside it. This template offered none: 27 flat
        <section> siblings, no <article>, no <main>. Measured 2026-09-19, that
        cost the page 41 of its 44 headings — 7% survived extraction, against
        80% on /compare/wise-vs-remitly and 67% on a guide using the same
        extractor and settings. Every question-shaped H2 ("What is the cheapest
        way to send GBP to INR?", "How long does it take…") was destroyed, along
        with the FCA/FSCS safety material that answers the questions we are
        measurably never cited on.

        The corridor family is the largest on the site and AI assistants are its
        best-converting channel, so this is the single highest-leverage
        structural change available. Re-measure heading survival after deploy —
        container structure was the strongest remaining hypothesis after the
        React comment-separator one was tested and disproved, but it is a
        hypothesis, not a diagnosed repair.
      */}
      {/* data-compared-providers: the count the <title> was resolved against
          (same quotes, same amount). check:claims --built reads it to hold a
          "Cheapest"/"Best" title to MIN_PROVIDERS_FOR_SUPERLATIVE_TITLE. */}
      <article data-compared-providers={comparison.compared.length}>
      {/* ─── Premium Corridor Hero — best-provider-as-hero, editorial below ─── */}
      <CorridorHero
        headingFrom={headingFrom}
        headingTo={headingTo}
        fromCurrency={fromCurrency}
        toCurrency={toCurrency}
        fromCurrencyCode={corridor.fromCurrency}
        toCurrencyCode={corridor.toCurrency}
        sampleAmount={sampleAmount}
        sendSymbol={sendSymbol}
        receiveSymbol={receiveSymbol}
        midRate={midRate}
        // Hub pages drop the hero's USD best-provider card: it repeated the US
        // page's, and the by-origin table directly below names each route's.
        best={hubMode ? undefined : best}
        worst={hubMode ? undefined : worst}
        quotes={hubMode ? [] : comparison.compared}
        dataUpdatedISO={freshness.latest}
        midRateISO={SITE_STATS.midMarketUpdatedAt}
        isCountryPage={isCountryPage}
        headingPrefix={headingPrefix}
        headingSuffix={headingSuffix}
        corridorSlug={slug}
        sponsor={sponsorShown ? pageSponsor : undefined}
      />

      {/* ─── AI-Citable Answer Block ─── */}
      {comparison.compared.length > 0 && (
        <section className="bg-[var(--color-primary-surface)] border-y border-[var(--color-primary-light)]">
          <Container className="py-5">
            <div className="max-w-3xl text-sm text-[var(--color-on-surface)] leading-relaxed">
              <p>
                <strong>Quick answer:</strong>{" "}
                {hubMode && hubAnswer ? hubAnswer : comparison.answer}
              </p>
              <p className="mt-2 text-xs text-[var(--color-on-surface-variant)]">
                {freshness.latest ? <>Latest pricing observation: <time dateTime={freshness.latest}>{formatLocalDate(freshness.latest.slice(0, 10))}</time>.
                  {freshness.oldest && freshness.oldest.slice(0, 10) !== freshness.latest.slice(0, 10) && <> Oldest observation used: <time dateTime={freshness.oldest}>{formatLocalDate(freshness.oldest.slice(0, 10))}</time>.</>}
                </> : "Pricing collection dates are unavailable."}
                {freshness.undated > 0 && " Some estimates have no recorded collection date."}
                {" "}
                {/* Says WHY eligibility needs confirming, rather than only that
                    it does. Quotes are keyed by currency pair and nothing else:
                    a field census over all 19,787 scraped rows found no sending
                    country on any source, so a {fromCurrency}→{toCurrency}
                    observation collected for one country cannot be told apart
                    from another's. 742 of 841 corridor pages (88%) share their
                    pair with at least one other page — twelve share each busy
                    EUR pair. See reports/content-quality-2026-09-11/ELIGIBILITY.md.
                    Do not soften this to imply we verified country coverage
                    until something in the pipeline records it. */}
                Quotes are kept per {fromCurrency}→{toCurrency} pair, not per country, so confirm the provider sends from {corridor.fromCountry || "your country"} before you commit. <Link href="/methodology" className="hover:underline">Methodology</Link>.
              </p>
            </div>
          </Container>
        </section>
      )}

      {/* ─── Quick Compare Widget ─── */}
      <section id="compare-widget" className="bg-[var(--color-surface-dim)] py-8 border-y border-[var(--color-outline)]">
        <Container>
          <div className="max-w-[860px] mx-auto">
            <ComparisonWidget
              defaultFrom={hubMode ? (originRows.find((r) => r.from !== fromCurrency)?.from ?? fromCurrency) : fromCurrency}
              defaultTo={toCurrency}
              defaultAmount={sampleAmount}
            />
          </div>
        </Container>
      </section>

      {/* ─── By sending country (country pages with a US twin) ─── */}
      {hubMode && (
        <section id="compare-providers" className="py-10">
          <Container>
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-6">
              Cheapest way to send money to {corridor.toCountry}, by sending country
            </h2>
            <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl divide-y divide-[var(--color-outline)] overflow-hidden">
              {originRows.map((r) => (
                <div key={r.from} className="flex flex-col lg:flex-row lg:items-center gap-4 px-5 py-4">
                  <div className="flex items-center gap-3 lg:w-[30%] min-w-0">
                    <CircleFlag code={r.from} size={28} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--color-on-surface)]">
                        {r.routes.map((route, i) => (
                          <span key={route.slug}>{i > 0 && ", "}<Link href={`/send-money/${route.slug}`} className="hover:text-[var(--color-primary)] hover:underline">{route.country}</Link></span>
                        ))}
                      </p>
                      <p className="text-xs text-[var(--color-on-surface-variant)] tabular-nums">{r.from} → {toCurrency} · {r.count} {r.count === 1 ? "estimate" : "estimates"}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 lg:flex-1 min-w-0">
                    <Image src={providerLogo(r.best.providerSlug, providers.find((pr) => pr.slug === r.best.providerSlug)?.logo)} alt="" width={32} height={32} className="w-8 h-8 rounded-lg object-contain bg-white border border-[var(--color-outline)] p-0.5 shrink-0" />
                    <p className="text-sm text-[var(--color-on-surface-variant)] tabular-nums">
                      <span className="font-medium text-[var(--color-on-surface)]">{getProviderName(r.best.providerSlug)}</span>: {r.symbol}{r.amount.toLocaleString("en-US")} becomes{" "}
                      <strong className="text-[var(--color-success-dark)]">{r.best.receiveAmount.toLocaleString("en-US", { maximumFractionDigits: 2 })} {toCurrency}</strong>
                      {r.markupPct !== null && <> · {r.markupPct.toFixed(2)}% over mid-market</>}
                      {r.count > 1 && r.spread > 0 && <> · {r.spread.toLocaleString("en-US", { maximumFractionDigits: 0 })} {toCurrency} ahead of the lowest</>}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <ProviderLink
                      href={getGoUrl(r.best.providerSlug, { sourceCurrency: r.from, targetCurrency: toCurrency, sourceAmount: r.amount, clickref: `country_hub:${slug}` })}
                      provider={r.best.providerSlug}
                      source={`country_hub:${slug}`}
                      corridor={`${r.from}-${toCurrency}`}
                      className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[var(--color-success-fill)] text-white text-sm font-semibold hover:opacity-90 whitespace-nowrap"
                    >
                      Send with {getProviderName(r.best.providerSlug)}
                    </ProviderLink>
                    <Link href={`/send-money/${r.routes[0].slug}`} fallbackHref={compareHashHref(r.from, toCurrency, r.amount)} className="text-sm text-[var(--color-primary)] hover:underline whitespace-nowrap">
                      All {r.count} →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* ─── Comparison Table ─── */}
      {!hubMode && (
      <section id="compare-providers" className="py-10">
        <Container>
          <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
            What is the cheapest way to send {fromCurrency} to {toCurrency}?
          </h2>
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-2">
            {thin
              ? `Sending ${sendSymbol}${sampleAmount.toLocaleString()} ${routeFromTo}: ${quotes.length} ${fromCurrency} → ${toCurrency} ${quotes.length === 1 ? "quote" : "quotes"} so far.`
              : `Sending ${sendSymbol}${sampleAmount.toLocaleString()} ${routeFromTo}, ranked by estimated payout.`}
          </p>
          {!thin && (
          <p className="flex items-center gap-1.5 text-xs text-[var(--color-on-surface-variant)] mb-6">
            <span className="relative flex h-1.5 w-1.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-60" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-green-500" />
            </span>
            Source: our collected quotes
          </p>
          )}

          {quotes.length > 0 ? (
            // Top 10 (+ TapTap) shown, the rest one tap away and still in the
            // HTML — owner decision 2026-10-17, src/lib/comparison-cap.ts.
            <ProviderListCollapse
              hiddenCount={collapsedRows.size}
              placement="corridor"
              corridor={`${fromCurrency}-${toCurrency}`}
              className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl overflow-hidden"
              buttonClassName="flex w-full items-center justify-center gap-1.5 border-t border-[var(--color-outline)] py-3.5 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--color-primary)]"
            >
              {/* Desktop header — hidden on mobile */}
              <div className="hidden sm:grid sm:grid-cols-[36px_1fr_110px_90px_130px_112px] gap-2 px-6 py-3 bg-[var(--color-surface-container)] text-xs font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wide">
                <span>#</span>
                <span>Provider</span>
                <span className="text-right">Rate</span>
                <span className="text-right">Fee</span>
                <span className="text-right">Recipient gets</span>
                <span className="sr-only">Send</span>
              </div>

              {/* Rows */}
              {listQuotes.map((q, i) => {
                const name = getProviderName(q.providerSlug);
                const provider = providers.find((p) => p.slug === q.providerSlug);
                const logo = providerLogo(q.providerSlug, provider?.logo);
                const isBest = i === 0;
                const markup = midRate > 0 ? ((midRate - q.exchangeRate) / midRate) * 100 : 0;
                const tiedAhead = tiedMarks.has(q.providerSlug);
                // A labelled extra price, never ranked (src/lib/cash-pickup.ts).
                const cash = q.isIndicative ? null : cashPickupFor(q.providerSlug, fromCurrency, toCurrency, sampleAmount);
                const cashLine = cash ? cashPickupLine(cash, receiveSymbol) : null;

                const rowBg = isBest ? "bg-[var(--color-success-surface-dim)]" : "";
                const borderTop = i === 0 ? "" : "border-t border-[var(--color-outline)]";

                return (
                  // data-ranked-row / data-receive / data-indicative: read by
                  // scripts/check-corridor-sort.ts, which asserts the ranked rows
                  // descend by payout (round-3 brief, worksheet 11).
                  <div
                    key={q.providerSlug}
                    data-ranked-row="main"
                    {...feeFreeMark(q)}
                    data-receive={q.receiveAmount}
                    data-indicative={q.isIndicative ? "1" : undefined}
                    data-collapsed-row={collapsedRows.has(q.providerSlug) ? "" : undefined}
                    className={`${rowBg} ${borderTop} sm:border-t sm:border-[var(--color-outline)] ${isBest ? "sm:border-t-0" : ""}`}
                  >
                    {/* Mobile layout — two rows */}
                    <div className="sm:hidden px-4 py-3">
                      <div className="flex items-start gap-3">
                        <span className={`text-2sm font-medium tabular-nums shrink-0 w-5 text-center mt-1.5 ${isBest ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface-variant)]"}`}>
                          {q.isIndicative ? "–" : i + 1}
                        </span>
                        <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-white border border-[var(--color-outline)]/40">
                          <Image src={logo} alt={`${name} logo`} width={36} height={36} className="w-full h-full object-contain p-1" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--color-on-surface)] truncate">
                            {companyPageRenders(q.providerSlug)
                              ? <Link href={`/companies/${q.providerSlug}`} className="hover:text-[var(--color-primary)]">{name}</Link>
                              : name}
                            <SponsoredTag provider={q.providerSlug} from={fromCurrency} to={toCurrency} />
                          </p>
                          <p className="text-2xs text-[var(--color-on-surface-variant)] mt-0.5 truncate">{q.transferSpeed}</p>
                          {cashLine && <p className="text-2xs text-[var(--color-on-surface-variant)] mt-0.5" data-cash-pickup="">{cashLine}</p>}
                          {q.isIndicative && <IndicativeRowNote quote={q} />}
                          {tiedAhead && <TiedNote rating={q.rating} />}
                          {isBest && (
                            <span className="inline-block mt-1 text-2xs text-[var(--color-success-dark)] bg-[var(--color-success-surface)] px-1.5 py-0.5 rounded font-medium">
                              Best value
                            </span>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-sm font-semibold tabular-nums ${isBest ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface)]"}`}>
                            {receiveSymbol}{q.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                          <p className="text-2xs text-[var(--color-on-surface-variant)] mt-0.5">recipient gets</p>
                        </div>
                      </div>
                      <div className="mt-2.5 pl-[68px]">
                        <ProviderLink
                          href={getGoUrl(q.providerSlug, {
                            sourceCurrency: fromCurrency,
                            targetCurrency: toCurrency,
                            sourceAmount: sampleAmount,
                          })}
                          provider={q.providerSlug}
                          corridor={`${fromCurrency}-${toCurrency}`}
                          rank={i + 1}
                          source="corridor_table_mobile"
                          className={`flex items-center justify-center w-full h-12 rounded-full text-sm font-semibold transition-colors ${
                            isBest
                              ? "bg-[var(--color-success-fill)] text-white active:opacity-90"
                              : "border border-[var(--color-success-dark)] text-[var(--color-success-dark)] active:bg-[var(--color-success-surface)]"
                          }`}
                        >
                          Send with {name}
                        </ProviderLink>
                      </div>
                      <div className="flex items-center gap-3 mt-2 pl-[68px] text-2xs text-[var(--color-on-surface-variant)] tabular-nums">
                        <span>Rate <span className="text-[var(--color-on-surface)]">{q.exchangeRate.toFixed(4)}</span></span>
                        <span className="text-[var(--color-outline)]">·</span>
                        <span>Fee <span className="text-[var(--color-on-surface)]">{q.feeUnknown ? "not published" : q.fee === 0 ? "Free" : `${sendSymbol}${q.fee.toFixed(2)}`}</span></span>
                        {markup > 0 && markup < 10 && (
                          <>
                            <span className="text-[var(--color-outline)]">·</span>
                            <span>{markup.toFixed(2)}% markup</span>
                          </>
                        )}
                      </div>
                      {badgeByProvider[q.providerSlug] && (
                        <div className="mt-1.5 pl-[68px]">
                          <ProviderBadgeTag badge={badgeByProvider[q.providerSlug]} />
                        </div>
                      )}
                      {(() => {
                        const pi = getProviderInsight(fromCurrency, toCurrency, q.providerSlug);
                        const sp = rateInsight?.sparklines[q.providerSlug];
                        return pi && sp ? (
                          <div className="pl-[68px] mt-1">
                            <ProviderRateInsightLine insight={pi} sparklineData={sp} toCurrency={toCurrency} />
                          </div>
                        ) : null;
                      })()}
                    </div>

                    {/* Desktop layout */}
                    <div className="hidden sm:grid sm:grid-cols-[36px_1fr_110px_90px_130px_112px] gap-2 items-center px-6 py-3">
                      <span className={`text-2sm font-medium ${isBest ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface-variant)]"}`}>
                        {q.isIndicative ? "–" : i + 1}
                      </span>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-white flex items-center justify-center text-2xs font-medium text-[var(--color-on-surface-variant)] relative">
                          <Image src={logo} alt={`${name} logo`} width={32} height={32} className="w-full h-full object-contain p-1" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--color-on-surface)] truncate">
                            {companyPageRenders(q.providerSlug)
                              ? <Link href={`/companies/${q.providerSlug}`} className="hover:text-[var(--color-primary)] hover:underline">{name}</Link>
                              : name}
                            <SponsoredTag provider={q.providerSlug} from={fromCurrency} to={toCurrency} />
                            {isBest && (
                              <span className="ml-1.5 text-2xs text-[var(--color-success-dark)] bg-[var(--color-success-surface)] px-1.5 py-0.5 rounded font-medium">
                                Best value
                              </span>
                            )}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="text-2xs text-[var(--color-on-surface-variant)]">{q.transferSpeed}</span>
                            {markup > 0 && markup < 10 && (
                              <span className="text-2xs text-[var(--color-on-surface-variant)]">
                                {markup.toFixed(2)}% markup
                              </span>
                            )}
                          </div>
                          {cashLine && <p className="text-2xs text-[var(--color-on-surface-variant)]" data-cash-pickup="">{cashLine}</p>}
                          {q.isIndicative && <IndicativeRowNote quote={q} />}
                          {tiedAhead && <TiedNote rating={q.rating} />}
                          {badgeByProvider[q.providerSlug] && (
                            <div className="mt-0.5">
                              <ProviderBadgeTag badge={badgeByProvider[q.providerSlug]} />
                            </div>
                          )}
                          {(() => {
                            const pi = getProviderInsight(fromCurrency, toCurrency, q.providerSlug);
                            const sp = rateInsight?.sparklines[q.providerSlug];
                            return pi && sp ? (
                              <ProviderRateInsightLine insight={pi} sparklineData={sp} toCurrency={toCurrency} />
                            ) : null;
                          })()}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-[var(--color-on-surface)] tabular-nums">
                          {q.exchangeRate.toFixed(4)}
                        </p>
                        {rateInsight?.sparklines[q.providerSlug] && rateInsight.sparklines[q.providerSlug].length >= 2 && (
                          <Sparkline data={rateInsight.sparklines[q.providerSlug]} width={64} height={18} />
                        )}
                      </div>
                      <p className="text-sm text-[var(--color-on-surface)] text-right tabular-nums">
                        {q.feeUnknown ? FEE_NOT_PUBLISHED : q.fee === 0 ? "Free" : `${sendSymbol}${q.fee.toFixed(2)}`}
                      </p>
                      <p className={`text-sm font-medium text-right tabular-nums ${isBest ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface)]"}`}>
                        {receiveSymbol}{q.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      {/* Every row is actionable. Until now only the #1 provider carried a
                          /go link and rows 2..n linked to our own /companies review, so a
                          reader who preferred row 4 had no way to act without a detour —
                          and that click fired no provider_clicked at all. */}
                      <ProviderLink
                        href={getGoUrl(q.providerSlug, {
                          sourceCurrency: fromCurrency,
                          targetCurrency: toCurrency,
                          sourceAmount: sampleAmount,
                        })}
                        provider={q.providerSlug}
                        corridor={`${fromCurrency}-${toCurrency}`}
                        rank={i + 1}
                        source="corridor_table"
                        className={`inline-flex items-center justify-center h-11 px-4 rounded-full text-2sm font-semibold transition-colors ${
                          isBest
                            ? "bg-[var(--color-success-fill)] text-white hover:opacity-90"
                            : "border border-[var(--color-success-dark)] text-[var(--color-success-dark)] hover:bg-[var(--color-success-surface)]"
                        }`}
                      >
                        Send
                      </ProviderLink>
                    </div>
                  </div>
                );
              })}
            </ProviderListCollapse>
          ) : (
            <Card>
              <p className="text-sm text-[var(--color-on-surface-variant)] text-center py-4">
                No provider quotes available for this corridor yet. Try the{" "}
                <Link href="/send-money" className="text-[var(--color-primary)] hover:underline">
                  comparison tool
                </Link>{" "}
                for live results.
              </p>
            </Card>
          )}

          {/* Savings callout */}
          {savings > 0 && (
            <div className="mt-4 bg-[var(--color-success-surface)] border border-[var(--color-success-dark)]/20 rounded-lg px-5 py-4 flex items-start gap-3">
              <svg className="w-5 h-5 text-[var(--color-success-dark)] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <p className="text-sm text-[var(--color-success-dark)]">
                <strong>Estimated payout difference:</strong>{" "}
                <strong>
                  {receiveSymbol}{savings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>{" "}
                between first and last on {sendSymbol}{sampleAmount.toLocaleString()}.
              </p>
            </div>
          )}

          {/* No sponsor card after the ranked list (owner 2026-12-18: "make sure
              we haven't overcrowded"): the sponsor's one card on a corridor page
              is the hero's, under the top-ranked provider (CorridorHero), beside
              the bar for visitors in its countries. */}
        </Container>
      </section>
      )}

      {/* ─── SendScore, straight after the results ───
           The timing answer where the choice is made, placed after the ranked
           list so no Send button moves (owner decision, 2026-09-30). The full
           card with its components stays in Rate History below. */}
      {!hubMode && rateInsight?.sendScore && (
        <Container className="pt-2 pb-6">
          <SendScoreStrip
            score={rateInsight.sendScore}
            fromCurrency={fromCurrency}
            toCurrency={toCurrency}
            consistency={consistency}
          />
        </Container>
      )}

      {/* ─── Editorial Intro — moved below the comparison table.
           Answer first, context second: the user came to compare; once they
           see the data they're more willing to read the context. */}
      <section className="bg-[var(--color-surface)] py-8 sm:py-10 border-t border-[var(--color-outline)]">
        <Container>
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-on-surface-muted)] mb-5">
              <span>By <Link href="/about/awais-imran" className="text-[var(--color-on-surface-variant)] hover:text-[var(--color-primary)] transition-colors">Awais Imran</Link></span>
              <span className="text-[var(--color-outline)]">·</span>
              <span>Pricing collected from provider APIs and comparison sources</span>
            </div>
            <div className="mb-5">
              <AffiliateDisclosure />
            </div>
            <div className="text-[15px] text-[var(--color-on-surface-variant)] leading-relaxed space-y-4">
              {/* Template intros/contexts (Corridor.genericIntro/genericContext)
                  are skipped: the quick answer above already says what they
                  gestured at, with this route's numbers. */}
              {corridorEditorial ? (
                <p dangerouslySetInnerHTML={{ __html: renderDataTokens(corridorEditorial.theRoute) }} />
              ) : !corridor.genericIntro ? (
                <p>{corridor.intro}</p>
              ) : null}
              {corridor.highlights && corridor.highlights.length > 0 ? (
                <ul className="space-y-2.5 mt-4">
                  {corridor.highlights.map((h, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-[6px] shrink-0 w-1.5 h-1.5 rounded-full bg-[var(--color-primary)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              ) : corridorEditorial ? (
                <p dangerouslySetInnerHTML={{ __html: renderDataTokens(corridorEditorial.measuredRecord) }} />
              ) : !corridor.genericContext ? (
                <p>{corridor.context}</p>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      {/* Hand-written editorial — content brief §4. Only for the corridors named
          in Pages_to_Rewrite_30pct; the local-rails content is specific to the
          destination and cannot be said about any other route, which is what
          the brief asks these blocks to do. */}
      {corridorEditorial && (
        <section className="bg-[var(--color-surface-dim)] py-8 sm:py-10 border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl space-y-8">
              <div>
                <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
                  {corridorEditorial.localRails.heading}
                </h2>
                <p
                  className="text-[15px] text-[var(--color-on-surface-variant)] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderDataTokens(corridorEditorial.localRails.body) }}
                />
              </div>
              <div>
                <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
                  {corridorEditorial.beforeYouSend.heading}
                </h2>
                <p
                  className="text-[15px] text-[var(--color-on-surface-variant)] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderDataTokens(corridorEditorial.beforeYouSend.body) }}
                />
              </div>
              {corridorEditorial.sections?.map((section) => (
                <div key={section.heading}>
                  <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
                    {section.heading}
                  </h2>
                  <div
                    className="text-[15px] text-[var(--color-on-surface-variant)] leading-relaxed space-y-3 [&_a]:text-[var(--color-primary)] [&_a:hover]:underline"
                    dangerouslySetInnerHTML={{ __html: renderDataTokens(section.body) }}
                  />
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* ─── Best Provider Summary ─── */}
      {!hubMode && best && (
        <section className="py-10 bg-[var(--color-surface-dim)]">
          <Container>
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-6">
              Which provider offers the best {fromCurrency} to {toCurrency} rate?
            </h2>
            <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl p-6 max-w-2xl">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-14 h-14 rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0">
                  <Image
                    src={providerLogo(best.providerSlug, providers.find((p) => p.slug === best.providerSlug)?.logo)}
                    alt={getProviderName(best.providerSlug)}
                    width={56}
                    height={56}
                    className="object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-[var(--color-on-surface)]">
                    {getProviderName(best.providerSlug)}
                  </h3>
                  <RatingBadge rating={best.rating} label={best.ratingLabel} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
                <div className="bg-[var(--color-surface-dim)] rounded-lg p-3">
                  <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide">Exchange rate</p>
                  <p className="text-base font-medium text-[var(--color-on-surface)] mt-1">{best.exchangeRate.toFixed(4)}</p>
                </div>
                <div className="bg-[var(--color-surface-dim)] rounded-lg p-3">
                  <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide">Fee</p>
                  <p className="text-base font-medium text-[var(--color-on-surface)] mt-1">
                    {best.fee === 0 ? "Free" : `${sendSymbol}${best.fee.toFixed(2)}`}
                  </p>
                </div>
                <div className="bg-[var(--color-surface-dim)] rounded-lg p-3">
                  <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide">Recipient gets</p>
                  <p className="text-base font-medium text-[var(--color-success-dark)] mt-1">
                    {receiveSymbol}{best.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-[var(--color-surface-dim)] rounded-lg p-3">
                  <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide">Speed</p>
                  <p className="text-base font-medium text-[var(--color-on-surface)] mt-1">{best.transferSpeed}</p>
                </div>
              </div>

              {providers.find((p) => p.slug === best.providerSlug) && (
                <div className="flex gap-3">
                  <PrimaryButton href={`/companies/${best.providerSlug}`} size="sm">
                    Read full review
                  </PrimaryButton>
                  <ProviderLink
                    href={getGoUrl(best.providerSlug, { sourceCurrency: corridor.fromCurrency, targetCurrency: corridor.toCurrency })}
                    provider={best.providerSlug}
                    corridor={`${corridor.fromCurrency}-${corridor.toCurrency}`}
                    source="corridor_best_provider"
                    className="inline-flex items-center h-9 px-5 text-2sm font-medium text-[var(--color-primary)] border border-[var(--color-primary)] rounded-full hover:bg-[var(--color-primary-surface)] transition-colors"
                  >
                    Visit {getProviderName(best.providerSlug)}
                  </ProviderLink>
                </div>
              )}
            </div>
          </Container>
        </section>
      )}

      {/* ─── Crypto / stablecoin rails — secondary block below the affiliate
           comparison. Renders only when we have rail data for this corridor;
           its CTA is a "how it works" path, not an affiliate link, so it never
           competes with provider_clicked. ─── */}
      {/* Crypto rails are properties of the payout currency, so sender pages
          with a destination page leave them to it (2026-09-25) — and the
          destination page, hub mode included, carries them (2026-10-08: with
          both excluded, /cash-out/india and /philippines had no corridor
          linking them). */}
      {!destinationHubSlug && (
      <section className="py-2 bg-[var(--color-surface-dim)]">
        <Container>
          <CryptoRailSection from={fromCurrency} to={toCurrency} amount={sampleAmount} />
        </Container>
      </section>
      )}

      {/* ─── Guides, fees & details — collapsed on mobile so live results stay near the fold.
           All content remains in the DOM for AI citation, FAQ schema, and link equity. ─── */}
      <MobileDetailsRail label="Guides, fees & how it works">

      {editorialNote && (
        <section id="editorial-analysis" className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
              <Card>
                <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-3">
                  {editorialNote.title}
                </h2>
                <p className="editorial-note text-sm text-[var(--color-on-surface-variant)] leading-relaxed mb-5" data-ai-cite="true">
                  {editorialNote.summary}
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
              </Card>

              <Card className="bg-[var(--color-surface-dim)]">
                <h3 className="text-base font-medium text-[var(--color-on-surface)] mb-3">
                  {editorialNote.warningTitle}
                </h3>
                <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed mb-4">
                  {editorialNote.warningBody}
                </p>
                {!hubMode && consistency?.summary && (
                  <p className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed mb-4">
                    {consistency.summary}
                  </p>
                )}
                {corridorRelatedNews[slug] && isLinkEligible(`/news/${corridorRelatedNews[slug].slug}`) && (
                  <div className="pt-3 border-t border-[var(--color-outline)]">
                    <p className="text-2xs font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-2">
                      In the news
                    </p>
                    <Link
                      href={`/news/${corridorRelatedNews[slug].slug}`}
                      className="text-2sm text-[var(--color-primary)] hover:underline leading-snug block"
                    >
                      {corridorRelatedNews[slug].label} →
                    </Link>
                  </div>
                )}
              </Card>
            </div>
          </Container>
        </section>
      )}

      {/* ─── Best Provider For ─── */}
      {!hubMode && !thin && quotes.length > 0 && (() => {
        const cheapest = quotes[0]; // already sorted by best value
        const fastest = [...quotes].sort((a, b) => {
          const speedOrder = (s: string) => {
            const lower = s.toLowerCase();
            if (lower.includes("instant") || lower.includes("minute")) return 0;
            if (lower.includes("hour")) return 1;
            if (lower.includes("1") && lower.includes("day")) return 2;
            return 3;
          };
          return speedOrder(a.transferSpeed) - speedOrder(b.transferSpeed);
        })[0];
        const cashPickup = quotes.find((q) => {
          const p = providers.find((pr) => pr.slug === q.providerSlug);
          return p?.deliveryMethods.some((m) => m.toLowerCase().includes("cash"));
        });
        const bankTransfer = quotes.find((q) => {
          const p = providers.find((pr) => pr.slug === q.providerSlug);
          return p?.deliveryMethods.some((m) => m.toLowerCase().includes("bank"));
        });

        const categories = [
          { label: "Cheapest transfer", Icon: PiggyBank, provider: cheapest, reason: `Delivers the most ${toCurrency} for your money` },
          { label: "Fastest transfer", Icon: Zap, provider: fastest, reason: fastest ? `Delivers in ${fastest.transferSpeed}` : "" },
          { label: "Cash pickup", Icon: Store, provider: cashPickup, reason: "Widest cash pickup network" },
          { label: "Bank transfer", Icon: Landmark, provider: bankTransfer, reason: `Best rate for bank deposit to ${corridor.isCurrencyCorridor ? toCurrency : corridor.toCountry}` },
        ].filter((c): c is { label: string; Icon: LucideIcon; provider: NonNullable<typeof cheapest>; reason: string } => Boolean(c.provider));

        return (
          <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
            <Container>
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                Which provider suits each {fromCurrency}→{toCurrency} transfer?
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
                {cheapest.providerSlug === fastest.providerSlug
                  ? `${getProviderName(cheapest.providerSlug)} currently leads on both cost and speed for ${routeLabel}.`
                  : `${getProviderName(cheapest.providerSlug)} currently delivers the most ${toCurrency} on this route, while ${getProviderName(fastest.providerSlug)} is the fastest.`}
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {categories.map(({ label, Icon, provider: quote, reason }) => {
                  const name = getProviderName(quote!.providerSlug);
                  const p = providers.find((pp) => pp.slug === quote!.providerSlug);
                  const logo = providerLogo(quote!.providerSlug, p?.logo);
                  return (
                    <div key={label} className="bg-[var(--color-surface-dim)] border border-[var(--color-outline)] rounded-2xl p-5">
                      <div className="w-10 h-10 rounded-2xl bg-[var(--color-surface)] border border-[var(--color-outline)]/60 flex items-center justify-center mb-3">
                        <Icon className="w-5 h-5 text-[var(--color-primary)]" strokeWidth={1.75} />
                      </div>
                      <p className="text-[11px] font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-3">{label}</p>
                      <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 bg-[var(--color-surface)] flex items-center justify-center relative">
                          <Image src={logo} alt={name} width={32} height={32} className="w-full h-full object-contain p-1" />
                        </div>
                        <p className="text-sm font-medium text-[var(--color-on-surface)]">{name}</p>
                      </div>
                      <p className="text-xs text-[var(--color-on-surface-variant)]">{reason}</p>
                    </div>
                  );
                })}
              </div>
            </Container>
          </section>
        );
      })()}

      {/* The generic three-step "how to send" block was removed on 2026-09-20.
          Measured at 94-100% repeated text across the corridor family: it
          restated the same instructions with the currency name swapped and
          carried no route-specific fact. See
          reports/seo-audit-2026-09-20/FOLLOWUP.md. */}

      {/* ─── What You Need (Recipient Requirements) ─── */}
      {countryDetails && destinationHubSlug && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">Recipient details: {corridor.fromCountry} to {corridor.toCountry}</h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] mb-3">
                Before sending from {corridor.fromCountry}, confirm these details with your recipient in {corridor.toCountry}: {countryDetails.recipientRequirements.filter((req) => req.required).map((req) => req.label).join(", ")}.
              </p>
              <Link href={`/send-money/${destinationHubSlug}`} unlinked="hide" className="text-sm text-[var(--color-primary)] underline">Receiving requirements and examples for {corridor.toCountry}</Link>
            </div>
          </Container>
        </section>
      )}
      {countryDetails && !destinationHubSlug && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                What you need to send money to {corridor.toCountry}
              </h2>
              <div className="space-y-3">
                {countryDetails.recipientRequirements.map((req) => (
                  <div key={req.label} className="flex items-start gap-3 bg-[var(--color-surface-dim)] border border-[var(--color-outline)] rounded-xl p-4">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${req.required ? "bg-[var(--color-primary)] text-white" : "bg-[var(--color-outline)] text-[var(--color-on-surface-variant)]"}`}>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-[var(--color-on-surface)]">{req.label}</p>
                        {!req.required && (
                          <span className="text-2xs font-medium text-[var(--color-on-surface-variant)] bg-[var(--color-surface-container)] px-1.5 py-0.5 rounded">Optional</span>
                        )}
                      </div>
                      <p className="text-2sm text-[var(--color-on-surface-variant)] mt-0.5 leading-relaxed">{req.description}</p>
                      {req.example && (
                        <p className="text-xs text-[var(--color-primary)] mt-1 font-mono">Example: {req.example}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {countryDetails.sources && <p className="mt-3 mb-3 text-xs text-[var(--color-on-surface-variant)]">Provider sources for these receiving options: {countryDetails.sources.map((source, index) => <span key={source.url}>{index > 0 && " · "}<a {...(trackedProviderLinkProps(source.url, "corridor_sources") ?? { href: source.url })} className="underline">{source.label}</a></span>)}</p>}
              {countryDetails.requirementsNote && (
                <div className="mt-4 bg-[var(--color-primary-surface)] border border-[var(--color-primary)]/20 rounded-lg px-5 py-4">
                  <p className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">
                    <strong className="text-[var(--color-on-surface)]">Note:</strong> {countryDetails.requirementsNote}
                  </p>
                </div>
              )}
            </div>
          </Container>
        </section>
      )}

      {/* ─── Transfer Examples ─── */}
      {!hubMode && !thin && (() => {
        const exampleAmounts = [500, 1000, 5000];
        const exampleData = exampleAmounts.map((amt) => ({
          amount: amt,
          quotes: generateQuotes(amt, fromCurrency, toCurrency).slice(0, 6),
        }));

        return (
          <section className="py-10 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]">
            <Container>
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                Transfer examples: {fromCurrency} to {toCurrency}
              </h2>
              <div className="space-y-6">
                {exampleData.map(({ amount, quotes: exQuotes }) => (
                  <div key={amount}>
                    <h3 className="text-base font-medium text-[var(--color-on-surface)] mb-3">
                      Send {sendSymbol}{amount.toLocaleString()}
                    </h3>
                    {exQuotes.length > 0 ? (
                      <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl overflow-hidden">
                        {/* One responsive table: avoid emitting every quote twice. */}
                        <div className="overflow-x-auto">
                          <table className="w-full text-2sm text-left">
                            <thead className="bg-[var(--color-surface-container)] text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide">
                              <tr>
                                <th scope="col" className="px-4 py-2.5 font-medium">Provider</th>
                                <th scope="col" className="px-3 py-2.5 text-right font-medium">Fee</th>
                                <th scope="col" className="hidden sm:table-cell px-3 py-2.5 text-right font-medium">Rate</th>
                                <th scope="col" className="px-4 py-2.5 text-right font-medium">Receives</th>
                                <th scope="col" className="hidden sm:table-cell px-4 py-2.5 text-right font-medium">Speed</th>
                              </tr>
                            </thead>
                            <tbody>
                              {exQuotes.map((q, i) => (
                                <tr
                                  key={q.providerSlug}
                                  data-ranked-row={`example-${amount}`}
                                  {...feeFreeMark(q)}
                                  data-receive={q.receiveAmount}
                                  data-indicative={q.isIndicative ? "1" : undefined}
                                  className={`border-t border-[var(--color-outline)] ${i === 0 ? "bg-[var(--color-success-surface-dim)]" : ""}`}
                                >
                                  <th scope="row" className="px-4 py-2.5 font-medium">
                                    <span className={i === 0 ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface)]"}>{getProviderName(q.providerSlug)}</span>
                                    {q.isIndicative && <IndicativeRowNote quote={q} />}
                                    <span className="block sm:hidden text-2xs font-normal text-[var(--color-on-surface-variant)]">{q.exchangeRate.toFixed(2)} · {q.transferSpeed}</span>
                                  </th>
                                  <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{q.feeUnknown ? FEE_NOT_PUBLISHED : q.fee === 0 ? "Free" : `${sendSymbol}${q.fee.toFixed(2)}`}</td>
                                  <td className="hidden sm:table-cell px-3 py-2.5 text-right tabular-nums">{q.exchangeRate.toFixed(2)}</td>
                                  <td className={`px-4 py-2.5 text-right tabular-nums whitespace-nowrap font-medium ${i === 0 ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface)]"}`}>
                                    {receiveSymbol}{q.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                  </td>
                                  <td className="hidden sm:table-cell px-4 py-2.5 text-right text-2xs text-[var(--color-on-surface-variant)]">{q.transferSpeed}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ) : (
                      <p className="text-2sm text-[var(--color-on-surface-variant)]">No quotes available.</p>
                    )}
                  </div>
                ))}
              </div>
            </Container>
          </section>
        );
      })()}

      {/* ─── Fees Explanation ─── */}
      {((corridor.generatedNotes ? costSentence : corridor.feesNote) || (rateStory && !hubMode)) && (
      <section className="py-10">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
              {isCurrencyCorridor ? `How much does it cost to convert ${fromCurrency} to ${toCurrency}?` : `How much does it cost to send money ${corridor.fromCountry ? `from ${corridor.fromCountry} ` : ""}to ${corridor.toCountry}?`}
            </h2>
            <div className="text-sm md:text-md text-[var(--color-on-surface-variant)] leading-relaxed space-y-4">
              {/* Generated corridors never fall back to the generic fee note. */}
              {(corridor.generatedNotes ? costSentence : corridor.feesNote) && (
                <p>{corridor.generatedNotes ? costSentence : corridor.feesNote}</p>
              )}
              {rateStory && !hubMode && <p className="text-sm md:text-md">{rateStory}</p>}
            </div>
          </div>
        </Container>
      </section>
      )}

      {/* ─── Ways to Send Money ───
           A count of how the providers quoting THIS route can be paid. It
           replaced a grid of generic method cards ("Bank Transfer — usually
           cheapest, 1–3 business days") that printed the same six blurbs on
           every corridor (2026-09-25). */}
      {countryDetails?.receivingNote && !destinationHubSlug && (
        <section className="py-10 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]">
          <Container>
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
              Ways to send money to {corridor.toCountry}
            </h2>
            {/* The payment-method count line that sat here read the same on
                every corridor quoted by the same providers (2026-09-25). */}
            <p className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{countryDetails.receivingNote}</p>
          </Container>
        </section>
      )}

      {/* ─── How to Receive Money ─── (destination pages only: sender pages
           link to it from the recipient-details block above, 2026-09-25) */}
      {countryDetails && !destinationHubSlug && countryDetails.deliveryMethods.length > 0 && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-6">
              How can my recipient receive money in {corridor.toCountry}?
            </h2>
            {/* No summary line: the cards name each method, and a sentence
                listing them repeated the same words on every destination page. */}
            <div className="grid sm:grid-cols-2 gap-4">
              {countryDetails.deliveryMethods.map((dm) => {
                const m = dm.method.toLowerCase();
                const DeliveryIcon: LucideIcon =
                  m.includes("bank") ? Landmark :
                  m.includes("cash") ? Banknote :
                  (m.includes("wallet") || m.includes("pesa") || m.includes("jazz") || m.includes("gcash") || m.includes("easy") || m.includes("dana") || m.includes("ovo") || m.includes("pix") || m.includes("nequi") || m.includes("alipay") || m.includes("wechat")) ? Smartphone :
                  (m.includes("home") || m.includes("door")) ? Home :
                  m.includes("airtime") ? Radio :
                  m.includes("faster") ? Zap :
                  Send;
                return (
                <div key={dm.method} className="bg-[var(--color-surface-dim)] border border-[var(--color-outline)] rounded-2xl p-5">
                  <div className="flex items-center gap-2.5 mb-2">
                    <DeliveryIcon className="w-5 h-5 text-[var(--color-primary)]" strokeWidth={1.75} />
                    <h3 className="text-base font-medium text-[var(--color-on-surface)]">{dm.method}</h3>
                  </div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xs font-medium text-[var(--color-primary)] bg-[var(--color-primary-surface)] px-2 py-0.5 rounded-full">
                      {dm.speed}
                    </span>
                  </div>
                  <p className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed mb-3">{dm.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {dm.providers.slice(0, 4).map((pSlug) => (
                      <span key={pSlug} className="text-2xs text-[var(--color-on-surface-variant)] bg-[var(--color-surface)] border border-[var(--color-outline)] px-2 py-0.5 rounded">
                        {getProviderName(pSlug)}
                      </span>
                    ))}
                    {dm.providers.length > 4 && (
                      <span className="text-2xs text-[var(--color-on-surface-variant)] px-1">
                        +{dm.providers.length - 4} more
                      </span>
                    )}
                  </div>
                </div>
                );
              })}
            </div>
          </Container>
        </section>
      )}

      {/* ─── Bank & Broker Rates ─── */}
      {!hubMode && hasBankRates(fromCurrency, toCurrency) && (() => {
        const bankRates = getBankRates(fromCurrency, toCurrency, sampleAmount);
        const sourceUrl = getBankRatesSourceUrl(fromCurrency, toCurrency, sampleAmount);
        if (bankRates.length === 0) return null;

        const bestBank = bankRates[0];
        const worstBank = bankRates[bankRates.length - 1];
        const bankSpread = bestBank.receiveAmount - worstBank.receiveAmount;

        return (
          <section className="py-10 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]">
            <Container>
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                How do bank rates compare for {fromCurrency} to {toCurrency}?
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
                How do traditional banks and brokers compare for a {sendSymbol}{sampleAmount.toLocaleString()} {fromCurrency} to {toCurrency} transfer?
                {best && bestBank && best.receiveAmount > bestBank.receiveAmount && (
                  <> The best specialist provider above delivers <strong className="text-[var(--color-on-surface)]">{receiveSymbol}{(best.receiveAmount - bestBank.receiveAmount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> more than the top bank rate.</>
                )}
              </p>

              <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl overflow-hidden">
                {bankRates.map((br, i) => {
                  const isBestBank = i === 0;
                  return (
                    <div
                      key={br.providerSlug}
                      data-ranked-row="banks"
                      data-receive={br.receiveAmount}
                      className={`px-3 sm:px-6 py-3 sm:py-4 ${isBestBank ? "bg-[var(--color-success-surface-dim)] border-b-2 border-[var(--color-success-dark)]/20" : "bg-[var(--color-surface)] border-b border-[var(--color-outline)] last:border-b-0"}`}
                    >
                      {/* Desktop layout */}
                      <div className="hidden sm:flex items-center gap-5">
                        <span className={`text-2sm font-semibold tabular-nums w-5 text-center shrink-0 ${isBestBank ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface-variant)]"}`}>
                          {i + 1}
                        </span>

                        <div className="w-10 h-10 rounded-full overflow-hidden shrink-0 bg-white flex items-center justify-center text-sm font-semibold text-[var(--color-on-surface-variant)] border border-[var(--color-outline)]/50">
                          {br.provider.charAt(0)}
                        </div>

                        <div className="min-w-[140px] shrink-0">
                          <p className={`text-sm font-medium text-[var(--color-on-surface)] ${isBestBank ? "text-md" : ""}`}>
                            {br.provider}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className={`text-2xs font-semibold tracking-wide uppercase px-1.5 py-px rounded ${br.providerType === "BANK" ? "text-[var(--color-on-surface-variant)] bg-[var(--color-surface-container)]" : "text-[var(--color-primary)] bg-[var(--color-primary-surface)]"}`}>
                              {br.providerType === "BANK" ? "Bank" : "Broker"}
                            </span>
                          </div>
                        </div>

                        <div className="hidden md:flex items-center gap-6 flex-1 min-w-0">
                          <div className="w-[110px] shrink-0">
                            <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide font-medium">Speed</p>
                            <p className="text-2sm text-[var(--color-on-surface)] mt-0.5">{br.deliveryEstimate || "\u2014"}</p>
                          </div>
                          <div className="w-[80px] shrink-0">
                            <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide font-medium">Fee</p>
                            <p className={`text-2sm mt-0.5 ${br.fee === 0 ? "text-[var(--color-success-dark)] font-medium" : "text-[var(--color-on-surface)]"}`}>
                              {br.fee === 0 ? "Free" : `${sendSymbol}${br.fee.toFixed(2)}`}
                            </p>
                          </div>
                          <div className="w-[90px] shrink-0">
                            <p className="text-2xs text-[var(--color-on-surface-variant)] uppercase tracking-wide font-medium">Rate</p>
                            <p className="text-2sm text-[var(--color-on-surface)] mt-0.5 tabular-nums">{br.exchangeRate.toFixed(4)}</p>
                          </div>
                        </div>

                        <div className="flex-1 min-w-0" />

                        <div className="text-right shrink-0">
                          <p className={`tabular-nums font-semibold tracking-tight ${isBestBank ? "text-h4 sm:text-2xl text-[var(--color-success-dark)]" : "text-lg sm:text-xl text-[var(--color-on-surface)]"}`}>
                            {receiveSymbol}{br.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                          <p className="text-2xs text-[var(--color-on-surface-variant)] mt-0.5">Recipient gets</p>
                        </div>
                      </div>

                      {/* Mobile layout */}
                      <div className="flex sm:hidden items-start gap-3">
                        <span className={`text-xs font-semibold tabular-nums w-4 text-center mt-1 shrink-0 ${isBestBank ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface-variant)]"}`}>
                          {i + 1}
                        </span>
                        <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 bg-white flex items-center justify-center text-2sm font-semibold text-[var(--color-on-surface-variant)] border border-[var(--color-outline)]/50">
                          {br.provider.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[var(--color-on-surface)] truncate">{br.provider}</p>
                              <div className="flex items-center gap-2 mt-0.5">
                                <span className={`text-2xs font-semibold tracking-wide uppercase px-1.5 py-px rounded ${br.providerType === "BANK" ? "text-[var(--color-on-surface-variant)] bg-[var(--color-surface-container)]" : "text-[var(--color-primary)] bg-[var(--color-primary-surface)]"}`}>
                                  {br.providerType === "BANK" ? "Bank" : "Broker"}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`tabular-nums font-semibold tracking-tight ${isBestBank ? "text-lg text-[var(--color-success-dark)]" : "text-base text-[var(--color-on-surface)]"}`}>
                                {receiveSymbol}{br.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 text-2xs text-[var(--color-on-surface-variant)]">
                            <span>{br.deliveryEstimate || "\u2014"}</span>
                            <span className="w-px h-3 bg-[var(--color-outline)]" />
                            <span className={br.fee === 0 ? "text-[var(--color-success-dark)] font-medium" : ""}>{br.fee === 0 ? "Free" : `${sendSymbol}${br.fee.toFixed(2)}`} fee</span>
                            <span className="w-px h-3 bg-[var(--color-outline)]" />
                            <span className="tabular-nums">{br.exchangeRate.toFixed(4)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {bankSpread > 0 && (
                <div className="mt-4 bg-[var(--color-success-surface)] border border-[var(--color-success-dark)]/20 rounded-lg px-5 py-4 flex items-start gap-3">
                  <svg className="w-5 h-5 text-[var(--color-success-dark)] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  <p className="text-sm text-[var(--color-success-dark)]">
                    Even among banks, the difference is significant — {bankRates[0].provider} delivers{" "}
                    <strong>
                      {receiveSymbol}{bankSpread.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </strong>{" "}
                    more than {bankRates[bankRates.length - 1].provider} on a {sendSymbol}{sampleAmount.toLocaleString()} transfer.
                  </p>
                </div>
              )}

              {sourceUrl && (
                <p className="mt-4 text-xs text-[var(--color-on-surface-variant)]">
                  Bank rates sourced from{" "}
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-[var(--color-primary)] hover:underline"
                  >
                    ExchangeRates.org.uk
                  </a>
                  . Rates are indicative and updated daily.
                </p>
              )}
            </Container>
          </section>
        );
      })()}

      {/* ─── Transfer Limits & Regulations ───
           The sender-page summary of this block ("Receiving money in X…") was
           removed 2026-09-25: it read the same on every route into X, and the
           recipient-details block already links to the destination page. */}

      {countryDetails && !destinationHubSlug && (
        countryDetails.regulations.regulatoryBody ||
        countryDetails.regulations.inboundLimit ||
        countryDetails.regulations.documentationNeeded.length > 0 ||
        countryDetails.regulations.importantNotes.length > 0
      ) && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                What are the transfer limits and regulations for {corridor.toCountry}?
              </h2>

              <div className="space-y-5">
                {countryDetails.regulations.regulatoryBody && (
                  <div className="flex items-start gap-3">
                    <Landmark className="w-5 h-5 mt-0.5 text-[var(--color-primary)] shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-sm font-medium text-[var(--color-on-surface)]">Regulatory body</p>
                      <p className="text-sm text-[var(--color-on-surface-variant)]">{countryDetails.regulations.regulatoryBody}</p>
                    </div>
                  </div>
                )}

                {countryDetails.regulations.inboundLimit && (
                  <div className="flex items-start gap-3">
                    <BarChart3 className="w-5 h-5 mt-0.5 text-[var(--color-primary)] shrink-0" strokeWidth={1.75} />
                    <div>
                      <p className="text-sm font-medium text-[var(--color-on-surface)]">Inbound transfer limits</p>
                      <p className="text-sm text-[var(--color-on-surface-variant)]">{countryDetails.regulations.inboundLimit}</p>
                    </div>
                  </div>
                )}

                {countryDetails.regulations.documentationNeeded.length > 0 && (
                  <div>
                    <div className="flex items-start gap-3 mb-3">
                      <FileText className="w-5 h-5 mt-0.5 text-[var(--color-primary)] shrink-0" strokeWidth={1.75} />
                      <p className="text-sm font-medium text-[var(--color-on-surface)]">Documentation you may need</p>
                    </div>
                    <ul className="space-y-2 pl-9">
                      {countryDetails.regulations.documentationNeeded.map((doc) => (
                        <li key={doc} className="flex items-start gap-2">
                          <svg className="w-4 h-4 text-[var(--color-primary)] shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                          <span className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {countryDetails.regulations.importantNotes.length > 0 && (
                  <div className="bg-[var(--color-primary-surface)] border border-[var(--color-primary)]/20 rounded-xl p-5 mt-4">
                    <h3 className="text-sm font-medium text-[var(--color-on-surface)] mb-3">Important things to know</h3>
                    <ul className="space-y-2">
                      {countryDetails.regulations.importantNotes.map((note) => (
                        <li key={note} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] shrink-0 mt-1.5" />
                          <span className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </Container>
        </section>
      )}

      {/* ─── Delivery Times ─── */}
      {!thin && (
      <section className="py-10 bg-[var(--color-surface-dim)]">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
              {/* Rule 4: the destination alone repeated this H2 on every route
                  into the same country (10 into India); the origin names the page. */}
              {isCurrencyCorridor
                ? `How long does a ${fromCurrency} to ${toCurrency} transfer take?`
                : corridor.isCountryPage
                  ? `How long does it take to send money to ${corridor.toCountry}?`
                  : `How long does it take to send money from ${withThe(corridor.fromCountry)} to ${withThe(corridor.toCountry)}?`}
            </h2>
            <p className="text-sm md:text-md text-[var(--color-on-surface-variant)] leading-relaxed mb-3">
              {corridor.generatedNotes && deliverySentence ? deliverySentence : corridor.deliveryNote}
            </p>
            {/* Delivery times on this page are ADVERTISED, not measured.
                The 2026-09-06 census found speed data exists across ~4,200
                quotes and six sources, but every one of them is the provider's
                own published estimate — two are single-valued constants — and
                nothing in the pipeline records when a transfer actually landed.
                The prose says things like "GCash transfers arrive within
                minutes" in 29 places, which reads as measured performance.
                Rewriting those individually is editorial work; stating the
                basis once, next to the claim, is accurate now and does not
                invent precision. Do not upgrade this wording to imply we
                verified arrival times until something in the pipeline does. */}
            <p className="text-2xs text-[var(--color-on-surface-variant)] leading-relaxed mb-6">
              Provider-stated speeds for {corridor.toCountry}, not our measurement.
            </p>

            {!hubMode && !thin && (fastProviders.length > 0 || standardProviders.length > 0) && (
              <div className="grid sm:grid-cols-2 gap-4">
                {fastProviders.length > 0 && (
                  <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-2xs text-[var(--color-success)] border border-[var(--color-success)] rounded px-1.5 py-0 leading-[18px] font-medium">Fast</span>
                      <span className="text-2sm font-medium text-[var(--color-on-surface)]">Express delivery</span>
                    </div>
                    <ul className="space-y-2">
                      {fastProviders.slice(0, 5).map((q) => (
                        <li key={q.providerSlug} className="flex justify-between text-2sm">
                          <span className="text-[var(--color-on-surface)]">{getProviderName(q.providerSlug)}</span>
                          <span className="text-[var(--color-on-surface-variant)]">{q.transferSpeed}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {standardProviders.length > 0 && (
                  <div className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-xl p-5">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-2sm font-medium text-[var(--color-on-surface)]">Standard delivery</span>
                    </div>
                    <ul className="space-y-2">
                      {standardProviders.slice(0, 5).map((q) => (
                        <li key={q.providerSlug} className="flex justify-between text-2sm">
                          <span className="text-[var(--color-on-surface)]">{getProviderName(q.providerSlug)}</span>
                          <span className="text-[var(--color-on-surface-variant)]">{q.transferSpeed}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </Container>
      </section>
      )}

      {/* ─── Popular Banks ─── */}
      {countryDetails && !destinationHubSlug && countryDetails.popularBanks.length > 0 && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
                Popular banks in {corridor.toCountry}
              </h2>
              {/* The table names the banks; a sentence counting them and naming
                  the first two repeated it on every destination page. */}
              {!countryDetails.popularBanks.every((b) => b.swiftCode) && (
                <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
                  SWIFT/BIC codes are shown where we could verify them; confirm the rest with the receiving bank.
                </p>
              )}
              <div className="bg-[var(--color-surface-dim)] border border-[var(--color-outline)] rounded-xl overflow-hidden">
                {/* Table header */}
                <div className="grid grid-cols-[1fr_140px_1fr] gap-2 px-4 sm:px-6 py-3 bg-[var(--color-surface-container)] text-2xs font-medium text-[var(--color-on-surface-variant)] uppercase tracking-wide">
                  <span>Bank</span>
                  <span>SWIFT/BIC</span>
                  <span className="hidden sm:block">Notes</span>
                </div>
                {countryDetails.popularBanks.map((bank) => (
                  <div key={bank.name} className="grid grid-cols-[1fr_140px_1fr] gap-2 items-center px-4 sm:px-6 py-3 border-t border-[var(--color-outline)]">
                    <p className="text-2sm font-medium text-[var(--color-on-surface)]">{bank.name}</p>
                    <p className="text-xs font-mono text-[var(--color-on-surface-variant)]">{bank.swiftCode || "—"}</p>
                    <p className="text-xs text-[var(--color-on-surface-variant)] hidden sm:block">{bank.notes || "—"}</p>
                  </div>
                ))}
              </div>
            </div>
          </Container>
        </section>
      )}

      {/* ─── Rate History ─── */}
      {!hubMode && rateInsight && rateInsight.totalDays >= 3 && (
        <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
          <Container>
            {/* SendScore leads the history section: the timing answer first,
                then the chart that evidences it. Null when the corridor has
                under 7 days of history, in which case nothing renders. */}
            {rateInsight.sendScore && (
              <div className="mb-6">
                <SendScoreCard
                  score={rateInsight.sendScore}
                  fromCurrency={fromCurrency}
                  toCurrency={toCurrency}
                  consistency={consistency}
                />
              </div>
            )}
            <RateHistorySection
              insight={rateInsight}
              fromCurrency={fromCurrency}
              toCurrency={toCurrency}
              // Truncated only where the pair has its own history page (linked
              // below): there the full table is the same text twice. Elsewhere
              // the table is the only copy on the site and stays whole.
              maxDays={rateHistoryHref(`${fromCurrency.toLowerCase()}-to-${toCurrency.toLowerCase()}`) ? 14 : undefined}
            />
            {/* /exchange-rates/history/[pair] sets dynamicParams=false and keeps a
                small allowlist, so this link only exists for pairs that render —
                it was unconditional, producing 620 links to 404s. */}
            <div className="mt-4" hidden={!eligibleHref(rateHistoryHref(`${fromCurrency.toLowerCase()}-to-${toCurrency.toLowerCase()}`))}>
              <Link
                href={eligibleHref(rateHistoryHref(`${fromCurrency.toLowerCase()}-to-${toCurrency.toLowerCase()}`)) ?? "/exchange-rates/history"}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
              >
                See full {fromCurrency}/{toCurrency} rate history and charts
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>
          </Container>
        </section>
      )}

      {/* ─── English deep-content block for high-impression target corridors ─── */}
      {corridorDeepBlocks[slug] && (
        <section className="py-10 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
                {corridorDeepBlocks[slug].h2}
              </h2>
              {/* Rendered through renderDataTokens like every other editorial
                  field on this page. Without it a {{CORRIDOR_LEADER:…}} token
                  shipped literally to readers — it did, on /send-money/china-to-uk. */}
              <p
                className="text-sm md:text-md text-[var(--color-on-surface-variant)] leading-relaxed mb-6"
                dangerouslySetInnerHTML={{ __html: renderDataTokens(corridorDeepBlocks[slug].intro) }}
              />
              <h3 className="text-md font-medium text-[var(--color-on-surface)] mb-3">
                Frequently asked questions
              </h3>
              <div className="divide-y divide-[var(--color-outline)]">
                {corridorDeepBlocks[slug].faqs.map((faq) => (
                  <details key={faq.q} className="group py-4">
                    <summary className="flex items-center justify-between cursor-pointer list-none text-sm md:text-md font-medium text-[var(--color-on-surface)] hover:text-[var(--color-primary)] transition-colors">
                      {faq.q}
                      <svg
                        className="w-5 h-5 shrink-0 ml-4 text-[var(--color-on-surface-variant)] group-open:rotate-180 transition-transform"
                        fill="none" stroke="currentColor" viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </summary>
                    <p
                      className="mt-3 text-sm text-[var(--color-on-surface-variant)] leading-relaxed pr-8"
                      dangerouslySetInnerHTML={{ __html: renderDataTokens(faq.a) }}
                    />
                  </details>
                ))}
              </div>
            </div>
          </Container>
        </section>
      )}

      {/* ─── Swedish content block (sweden-* corridors only) ─── */}
      {swedishCorridorBlocks[slug] && (
        <section className="py-10 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]" lang="sv">
          <Container>
            <div className="max-w-3xl">
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-4">
                {swedishCorridorBlocks[slug].h2}
              </h2>
              <p className="text-sm md:text-md text-[var(--color-on-surface-variant)] leading-relaxed mb-6">
                {swedishCorridorBlocks[slug].intro}
              </p>
              <h3 className="text-md font-medium text-[var(--color-on-surface)] mb-3">
                Vanliga frågor
              </h3>
              <div className="divide-y divide-[var(--color-outline)]">
                {swedishCorridorBlocks[slug].faqs.map((faq) => (
                  <details key={faq.q} className="group py-4">
                    <summary className="flex items-center justify-between cursor-pointer list-none text-sm md:text-md font-medium text-[var(--color-on-surface)] hover:text-[var(--color-primary)] transition-colors">
                      {faq.q}
                      <svg
                        className="w-5 h-5 shrink-0 ml-4 text-[var(--color-on-surface-variant)] group-open:rotate-180 transition-transform"
                        fill="none" stroke="currentColor" viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </summary>
                    <p className="mt-3 text-sm text-[var(--color-on-surface-variant)] leading-relaxed pr-8">
                      {faq.a}
                    </p>
                  </details>
                ))}
              </div>
            </div>
          </Container>
        </section>
      )}

      </MobileDetailsRail>

      {/* ─── FAQ — collapsed on mobile; FAQPage schema preserved in DOM ─── */}
      <MobileDetailsRail label="Frequently asked questions">
      <section id="faq" className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-6">
              Common questions about sending money {routeFromTo}
            </h2>
            <div className="divide-y divide-[var(--color-outline)]">
              {resolvedFaqs.map((faq) => (
                <details key={faq.q} className="group py-4">
                  <summary className="flex items-center justify-between cursor-pointer list-none text-md font-medium text-[var(--color-on-surface)] hover:text-[var(--color-primary)] transition-colors">
                    {faq.q}
                    <svg
                      className="w-5 h-5 shrink-0 ml-4 text-[var(--color-on-surface-variant)] group-open:rotate-180 transition-transform"
                      fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </summary>
                  <p className="mt-3 text-sm text-[var(--color-on-surface-variant)] leading-relaxed pr-8">
                    {faq.a}
                  </p>
                  {faq.sources && (
                    <p className="mt-2 text-xs text-[var(--color-on-surface-variant)]">
                      Sources: {faq.sources.map((source, index) => (
                        <span key={source.url}>
                          {index > 0 && " · "}
                          <a {...(trackedProviderLinkProps(source.url, "corridor_faq_sources") ?? { href: source.url })} className="underline hover:text-[var(--color-primary)]">{source.label}</a>
                        </span>
                      ))}
                    </p>
                  )}
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>

      </MobileDetailsRail>

      {/* ─── Related: country sender list + country guide banner — collapsed on mobile ─── */}
      <MobileDetailsRail label="More for this corridor">

      {/* ─── Send from Specific Countries (country pages only; hub mode has the table) ─── */}
      {isCountryPage && !hubMode && (() => {
        const relatedCorridors = allCorridors
          .filter((c) => !c.isCurrencyCorridor && !c.isCountryPage && c.toCountry === corridor.toCountry)
          // corridorPageRenders, not just !GONE: Tier 3 corridors are outside
          // generateStaticParams and the route sets dynamicParams=false, so
          // linking one is a link to a 404. This rail alone accounted for a
          // large share of the 2,100 corridor→404 links found on 2026-09-02.
          .filter((c) => linkableCorridor(c.slug))
          .slice(0, 8);
        if (relatedCorridors.length === 0) return null;
        return (
          <section className="py-10 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
            <Container>
              <h2 className="text-h4 md:text-h3 font-normal text-[var(--color-on-surface)] mb-2">
                Send money to {corridor.toCountry} from these countries
              </h2>
              <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
                Compare providers for your specific sending country to get the most accurate rates and fees.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {relatedCorridors.map((c) => (
                  <Link
                    key={c.slug}
                    href={`/send-money/${c.slug}`}
                    className="flex items-center gap-3 bg-[var(--color-surface-dim)] border border-[var(--color-outline)] rounded-xl p-4 hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-surface)] transition-colors"
                  >
                    <CircleFlag code={c.fromCurrency} size={24} />
                    <div>
                      <p className="text-2sm font-medium text-[var(--color-on-surface)]">{c.fromCountry}</p>
                      <p className="text-2xs text-[var(--color-on-surface-variant)]">{c.fromCurrency} → {toCurrency}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </Container>
          </section>
        );
      })()}

      {/* ─── Other country pages ─── three neighbours in the list of country
           pages Google may index, rotated by this page's place in it, so each
           is linked from the body of three others (round-3 brief §5.3). Country
           names only, to keep shared text down (rule 3); not a heading. */}
      {isCountryPage && (() => {
        const at = LINKABLE_COUNTRY_PAGES.findIndex((c) => c.slug === slug);
        const pool = LINKABLE_COUNTRY_PAGES.filter((c) => c.slug !== slug);
        if (pool.length === 0) return null;
        const next = Array.from({ length: Math.min(3, pool.length) }, (_, i) => pool[((at < 0 ? 0 : at) + i) % pool.length]);
        return (
          <section className="py-6 bg-[var(--color-surface)] border-t border-[var(--color-outline)]">
            <Container>
              <p className="text-sm text-[var(--color-on-surface-variant)]">
                Other countries we compare:{" "}
                {next.map((c, i) => (
                  <span key={c.slug}>
                    {i > 0 && ", "}
                    <Link href={c.href} className="text-[var(--color-primary)] hover:underline">{c.label}</Link>
                  </span>
                ))}
                .
              </p>
            </Container>
          </section>
        );
      })()}

      {/* ─── Country guide banner ─── only where no destination page is linked
           already (sender pages carry that link in the recipient block). */}
      {!isCountryPage && !isCurrencyCorridor && !destinationHubSlug && (() => {
        const countrySlug = corridor.toCountry
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9-]/g, "");
        const countryPageSlug = `send-money-to-${countrySlug}`;
        // Defined in the corridor data is not the same as prerendered.
        if (!linkableCorridor(countryPageSlug)) return null;
        return (
          <section className="py-6 bg-[var(--color-primary-surface)] border-t border-[var(--color-outline)]">
            <Container>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 max-w-3xl">
                <div>
                  <p className="text-sm font-medium text-[var(--color-on-surface)]">
                    Everything about sending money to {corridor.toCountry}
                  </p>
                  <p className="text-2sm text-[var(--color-on-surface-variant)] mt-0.5">
                    Recipient requirements, delivery methods, regulations, popular banks, and more.
                  </p>
                </div>
                <Link
                  href={`/send-money/${countryPageSlug}`}
                  className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-cta)] text-[var(--color-cta-text)] text-2sm font-medium hover:bg-[var(--color-cta-hover)] transition-opacity"
                >
                  {corridor.toFlag} {corridor.toCountry} guide →
                </Link>
              </div>
            </Container>
          </section>
        );
      })()}

      </MobileDetailsRail>

      {/* ─── Cross-links ─── */}
      {/* "More transfers from X" + "Other routes to Y" together form the horizontal
         corridor graph — without them every /send-money/X-to-Y is a leaf node and
         link equity from the hub can't flow laterally. Both axes are sorted to put
         GSC-validated corridors (in SITEMAP_CORRIDOR_SLUGS) first so the link
         targets are pages that have already shown ranking signal. */}
      <CrossLinks
        background="white"
        sections={[
          {
            title: `More transfers from ${corridor.fromCountry}`,
            // Match on fromCountry, not fromCurrency: Germany sender ≠ Belgium
            // sender even though both use EUR. The label would otherwise lie.
            links: allCorridors
              .filter((c) => c.fromCountry === corridor.fromCountry && c.toCountry !== corridor.toCountry && !c.isCurrencyCorridor && !c.isCountryPage && c.slug !== slug)
              .filter((c) => linkableCorridor(c.slug))
              .sort((a, b) => Number(SITEMAP_CORRIDOR_SLUGS.has(b.slug)) - Number(SITEMAP_CORRIDOR_SLUGS.has(a.slug)))
              .slice(0, 5)
              .map((c) => ({
                href: `/send-money/${c.slug}`,
                label: `${c.fromCountry} to ${c.toCountry}`,
              })),
          },
          {
            title: `Other routes to ${corridor.toCountry}`,
            // Match on toCountry, not toCurrency: "routes to Germany" labelled
            // as "France → Belgium" would be misleading even though both use EUR.
            links: allCorridors
              .filter((c) => c.toCountry === corridor.toCountry && c.fromCountry !== corridor.fromCountry && !c.isCurrencyCorridor && !c.isCountryPage && c.slug !== slug)
              .filter((c) => linkableCorridor(c.slug))
              .sort((a, b) => Number(SITEMAP_CORRIDOR_SLUGS.has(b.slug)) - Number(SITEMAP_CORRIDOR_SLUGS.has(a.slug)))
              .slice(0, 5)
              .map((c) => ({
                href: `/send-money/${c.slug}`,
                label: `${c.fromCountry} to ${c.toCountry}`,
              })),
          },
          {
            // Third axis: same payout currency, different route. The country
            // axes above are already contextual, but this slot used to be the
            // global `popularCorridors` list filtered only to drop the current
            // pair — the same five links on ~419 corridor pages, which is both
            // duplicate text and a link graph that says nothing about the page
            // it sits on. Falls back to the popular list only when the payout
            // currency has too few rendering siblings.
            //
            // Window is rotated by slug rather than sliced from the head: a
            // head slice starves the tail of an ordered list of sibling links,
            // which is what left low-tier corridors with a single inbound link.
            title: payoutSiblings.length >= 3
              ? `Other routes paying out in ${toCurrency}`
              : "Popular corridors",
            links: (payoutSiblings.length >= 3
              ? rotate(payoutSiblings, slug)
                  .slice(0, 5)
                  .map((c) => ({ href: `/send-money/${c.slug}`, label: `${c.fromCountry} to ${c.toCountry}` }))
              : rotate(
                  popularCorridors.filter((c) => c.from !== fromCurrency || c.to !== toCurrency),
                  slug,
                )
                  .slice(0, 5)
                  .map((c) => {
                    const seoSlug = getCorridorSlug(c.from, c.to);
                    return {
                      href: seoSlug && linkableCorridor(seoSlug)
                        ? `/send-money/${seoSlug}`
                        : compareHashHref(c.from, c.to),
                      label: c.label,
                    };
                  })),
          },
          {
            title: "Top provider reviews",
            // Scraped providerSlugs include banks with no review page; the
            // route renders them on demand, which is how 1,340 links pointed at
            // pages for slugs like "z-rcher-kantonalbank".
            links: (hubMode ? [...new Map(originRows.map((r) => [r.best.providerSlug, r.best])).values()] : quotes)
              .filter((q) => companyPageRenders(q.providerSlug)).slice(0, 5).map((q) => ({
              href: `/companies/${q.providerSlug}`,
              label: `${getProviderName(q.providerSlug)} review`,
            })),
          },
          {
            // Prefer the corridor-specific guide (e.g. send-money-uk-to-india-guide)
            // over the country-wide one (send-money-to-india-guide) — Google sees ONE
            // clear parent guide per corridor instead of two competing links.
            // Generic site-wide links (compare, business, wire-transfer) were
            // duplicated across all 110 corridor pages, diluting equity; trimmed
            // to a focused set of 3 topical guides + the corridor's best parent.
            title: "Useful guides",
            links: [
              ...(() => {
                const best = getBestGuideLink(corridor.fromCountry, corridor.toCountry);
                return best ? [best] : [];
              })(),
              // The three fixed guide links that followed were the same on all
              // 163 corridor pages (2026-09-25); they are in the site footer.
            ],
          },
          {
            title: "Banking tools",
            links: [
              { href: `/swift-codes/${swiftSlugForCountry(corridor.toCountry)}`, label: `${corridor.toCountry} SWIFT/BIC codes` },
              ...(ibanSlugForCountry(corridor.toCountry) ? [{ href: `/iban/${ibanSlugForCountry(corridor.toCountry)}`, label: `${corridor.toCountry} IBAN format` }] : []),
              // Destination-specific only; the four fixed hub and explainer
              // links repeated on every corridor were dropped 2026-09-25.
            ].filter((l) => !l.href.includes("undefined")),
          },
          {
            // Bank comparison surface — surfaces relevant pilot banks based on
            // the sending currency. The bank pages exist to capture branded
            // queries (e.g. "wells fargo international transfer fee") while
            // routing equity from corridor pages — a hub-and-spoke design.
            title: "How does your bank compare?",
            links: (() => {
              const banksForCurrency: Record<string, { slug: string; name: string }[]> = {
                USD: [
                  { slug: "wells-fargo", name: "Wells Fargo" },
                  { slug: "chase", name: "Chase" },
                ],
                GBP: [
                  { slug: "hsbc", name: "HSBC" },
                  { slug: "lloyds", name: "Lloyds Bank" },
                  { slug: "barclays", name: "Barclays" },
                ],
              };
              const banks = banksForCurrency[fromCurrency] || [];
              return [
                ...banks.map((b) => ({
                  href: `/banks/${b.slug}`,
                  label: `${b.name} international transfer fees`,
                })),
                { href: "/banks", label: "All bank transfer fees compared" },
              ];
            })(),
          },
        ].filter((section, idx) =>
          // Thin routes keep the two route-specific columns only: the payout-
          // currency fallback, reviews, guides, tools and bank links read the
          // same across every route into the destination (2026-09-25).
          !thin || idx < 2)}
      />

      {/* ─── CTA ─── */}
      {/* Nothing to compare on a thin route, so no "compare all" box. */}
      {!thin && (
      <section className="py-12 bg-[var(--color-surface-dim)]">
        <div className="max-w-lg mx-auto px-6 text-center">
          <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
            Compare all providers for {routeLabel}
          </h2>
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
            Put in your own amount above.
          </p>
          {/* Anchors to the ComparisonWidget already on this page rather than
              navigating to /send-money#from=..&to=.. — a generic copy of the tool
              preloaded with the corridor the reader is already looking at. That
              link was on every corridor page, so it produced ~850 self-
              referential URLs which all canonicalise back to /send-money: crawl
              budget spent to reach a duplicate, on a site Google is barely
              crawling. A fragment is invisible to crawlers and keeps the reader
              in context. */}
          <PrimaryButton href="#compare-widget" size="lg">
            Compare providers now
          </PrimaryButton>

        </div>
      </section>
      )}

      {/* Partner spotlight — after every ranked comparison on this page,
          never inside one. The corridorLead prop is only populated when
          the partner's own row in `quotes` — the same array the ranked table
          and StickyBestCTA render — so the rate, payout and savings shown can
          never contradict what the reader sees ranked above. `isBest` gates
          the strong "most of all N providers" claim to corridors it actually
          tops; the savings line needs only that it beats the lowest-paying
          quote. Where we hold no TapTap quote at all, the block still renders
          for visibility and shows the site-wide facts with no numbers.
          See [[project_taptap_earned_highlight_sep11]].

          Suppressed outright on the corridors the partner already tops: there
          the ranked table has it at #1 with its rate, payout, fee and /go
          button, so the spotlight is a second copy of the same provider on one
          page rather than a pointer to one the reader has not met. Visibility
          is unaffected — it is at the top of the table — and paid placement
          stays disclosed by the <AffiliateDisclosure /> beside that table. */}
      {/* One sponsor per page: where a sponsorship's card runs on this route,
          TapTap's spotlight steps aside (src/data/sponsorships.ts). */}
      {best?.providerSlug !== "taptap-send" && !sponsorShown && (
      <PartnerFeatureBlock
        source={`taptap_spotlight:corridor:${slug}`}
        variant="section"
        linkContext={hubPartnerRow ? { from: hubPartnerRow.from, to: toCurrency, amount: hubPartnerRow.amount } : { from: fromCurrency, to: toCurrency, amount: sampleAmount }}
        quote={(() => {
          // Hub pages price the partner on a sending route of their own rather
          // than repeating the US page's USD quote (2026-09-25).
          if (hubMode) return hubPartnerRow ? getPartnerQuote(hubPartnerRow.from, toCurrency, hubPartnerRow.amount) : undefined;
          const tt = quotes.find((q) => q.providerSlug === "taptap-send");
          if (!tt) return undefined;
          return {
            fromCurrency,
            toCurrency,
            sendAmount: tt.sendAmount,
            receiveAmount: tt.receiveAmount,
            exchangeRate: tt.exchangeRate,
            fee: tt.fee,
            transferSpeed: tt.transferSpeed,
            worstReceiveAmount: worst?.receiveAmount,
            providerCount: quotes.length,
            isBest: best?.providerSlug === "taptap-send",
          };
        })()}
      />
      )}

      {/* FAQ structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: [
              ...resolvedFaqs.map((faq) => ({
                "@type": "Question",
                name: faq.q,
                acceptedAnswer: { "@type": "Answer", text: faq.a },
              })),
              ...(swedishCorridorBlocks[slug]?.faqs ?? []).map((faq) => ({
                "@type": "Question",
                name: faq.q,
                inLanguage: "sv",
                acceptedAnswer: { "@type": "Answer", text: faq.a, inLanguage: "sv" },
              })),
              ...(corridorDeepBlocks[slug]?.faqs ?? []).map((faq) => ({
                "@type": "Question",
                name: faq.q,
                // Tokens resolve here too, then any HTML a token emits is
                // stripped — schema.org Answer.text must be plain text, and it
                // has to say the same thing the visible answer above says.
                acceptedAnswer: { "@type": "Answer", text: plainTokens(faq.a) },
              })),
            ],
          }),
        }}
      />
      {/* ExchangeRateSpecification structured data for Google rich results */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ExchangeRateSpecification",
            currency: fromCurrency,
            currentExchangeRate: {
              "@type": "UnitPriceSpecification",
              price: midRate,
              priceCurrency: toCurrency,
              unitText: `1 ${fromCurrency}`,
            },
            // The mid-market instant this rate came from. dataUpdatedISO is
            // day-truncated to midnight, which dressed a date up as a time.
            validFrom: SITE_STATS.midMarketUpdatedAt,
            ...(best && {
              exchangeRateSpread: ((midRate - best.exchangeRate) / midRate * 100).toFixed(2) + "%",
            }),
          }),
        }}
      />
      {/* Provider offers structured data */}
      {quotes.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "FinancialProduct",
              name: `${fromCurrency} to ${toCurrency} Money Transfer`,
              description: comparison.answer,
              url: `https://sendmoneycompare.com/send-money/${slug}`,
              // A rate-only row has no price to publish (its fee is unknown).
              offers: quotes.filter((q) => !q.feeUnknown).slice(0, 5).map((q) => ({
                "@type": "Offer",
                name: `${getProviderName(q.providerSlug)} — ${fromCurrency} to ${toCurrency}`,
                offeredBy: {
                  "@type": "Organization",
                  name: getProviderName(q.providerSlug),
                },
                price: q.fee,
                priceCurrency: fromCurrency,
                description: `Exchange rate: ${q.exchangeRate.toFixed(4)}, Recipient gets: ${receiveSymbol}${q.receiveAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, Speed: ${q.transferSpeed}`,
              })),
            }),
          }}
        />
      )}
      {/* ItemList structured data — ranked provider list for this corridor */}
      {quotes.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "ItemList",
              name: `Best Ways to Send Money ${corridor.fromCountry ? `from ${corridor.fromCountry} ` : ""}to ${corridor.toCountry || toCurrency} ${new Date().getFullYear()}`,
              itemListOrder: "https://schema.org/ItemListOrderDescending",
              numberOfItems: Math.min(quotes.length, 10),
              // Only cite a url for providers that have a review page. A
              // ListItem url pointing at a 404 is a broken structured-data
              // reference, and scraped bank slugs have no page.
              // Each ListItem carries an `item` (round-4 brief §2.1: six pages had
              // ListItems with neither url nor item, for providers with no
              // review page). The url is cited only where that page renders.
              itemListElement: quotes.slice(0, 10).map((q, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": "Organization",
                  name: getProviderName(q.providerSlug),
                  ...(companyPageRenders(q.providerSlug) && {
                    url: `https://sendmoneycompare.com/companies/${q.providerSlug}`,
                  }),
                },
              })),
            }),
          }}
        />
      )}

      <RememberCorridor from={fromCurrency} to={toCurrency} amount={sampleAmount} anyOrigin={isCountryPage} />

      {/* Sticky best-provider CTA — appears on scroll. Floating chat bot sits at bottom-right;
          this bar sits above it so the two don't overlap on mobile. */}
      {best && (
        <StickyBestCTA
          providerSlug={best.providerSlug}
          providerName={getProviderName(best.providerSlug)}
          providerLogo={providerLogo(best.providerSlug, providers.find((p) => p.slug === best.providerSlug)?.logo)}
          providerUrl={getGoUrl(best.providerSlug, { sourceCurrency: fromCurrency, targetCurrency: toCurrency, sourceAmount: sampleAmount, clickref: "sticky_cta" })}
          receiveAmount={best.receiveAmount}
          receiveSymbol={receiveSymbol}
          fee={best.fee}
          sendSymbol={sendSymbol}
          savingsVsWorst={savings > 0 ? savings : undefined}
          fromCurrency={fromCurrency}
          toCurrency={toCurrency}
        />
      )}
      </article>
    </>
  );
}
