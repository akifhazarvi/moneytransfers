/**
 * Canonical social profiles for SendMoneyCompare — the single source of truth
 * for BOTH the Organization `sameAs` entity graph (src/app/[locale]/layout.tsx)
 * and the visible rel="me" links in the footer (src/components/Footer.tsx).
 *
 * sameAs (JSON-LD) and crawlable rel="me" markup reinforce the same entity
 * claim for Google's Knowledge Graph and for AI answer engines (AEO/GEO), so
 * the two must stay in step — importing both from here guarantees they do.
 *
 * Owner-supplied 2026-12-17 (rebrand of the earlier auto-generated X/Facebook
 * handles). A sameAs that 404s asserts an identity we cannot back, so only add
 * a profile here once it resolves to the real SendMoneyCompare account.
 */
export type SocialNetwork = "facebook" | "x" | "linkedin" | "instagram";

export interface SocialProfile {
  network: SocialNetwork;
  /** Accessible name — the icon links carry no visible text. */
  label: string;
  href: string;
}

export const SOCIAL_PROFILES: SocialProfile[] = [
  { network: "facebook", label: "SendMoneyCompare on Facebook", href: "https://www.facebook.com/UseSendMoneyCompare" },
  { network: "x", label: "SendMoneyCompare on X (formerly Twitter)", href: "https://x.com/SendMoneyCo" },
  { network: "linkedin", label: "SendMoneyCompare on LinkedIn", href: "https://www.linkedin.com/company/sendmoney-compare" },
  { network: "instagram", label: "SendMoneyCompare on Instagram", href: "https://www.instagram.com/sendmoneycompare/" },
];

/** Bare URLs for spreading into the Organization schema `sameAs` array. */
export const SOCIAL_PROFILE_URLS: string[] = SOCIAL_PROFILES.map((p) => p.href);
