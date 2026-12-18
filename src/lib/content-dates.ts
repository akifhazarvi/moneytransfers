/**
 * When each page's content last changed — the "Updated" date a page shows AND
 * the <lastmod> sitemap.ts submits for it. One constant, read by both, so the
 * two cannot disagree (check:lastmod asserts it on the built output).
 *
 * WHY
 * Round-3 freelance QA (2026-10-09), checklist item 7 "Facts verified; update
 * date and author provided": 40 eligible pages showed no date or no author,
 * 16 /swift-codes pages printed the BUILD date as "Updated" over a lastmod of
 * 2026-03-28, and 11 /travel pages printed their guide date over the day they
 * were reopened. The brief (§4.4D) also flagged a date that changes every day
 * as automated, so none of these is derived from the build, from "today" or
 * from the six-hourly quote data. Pages that show live figures say when those
 * were collected on a separate line ("Rates collected …", "as of …"), never
 * with the word "Updated".
 *
 * RULE
 * Bump a page's date when what it says changes — copy, figures it states,
 * structured data, links added in the content. Not for a redeploy, a data
 * refresh, a link-plumbing change (EligibleLink) or a byline. Each value below
 * is the date of the last such commit to that page or its content data.
 */

/** The author named on hub, reference and tool pages (editor-in-chief). */
export const EDITORIAL_AUTHOR_SLUG = "awais-imran";
/** The author named on methodology and research pages (owns the ranking methodology). */
export const METHODOLOGY_AUTHOR_SLUG = "ahsan-mukhtar";

// ── Families: one date for every page of the template ──

/** /swift-codes/[country] — country corridor links in the content (brief §5.3). */
export const SWIFT_CONTENT_DATE = "2026-10-09";
/** /iban/[country] — bank names readable, defunct banks dropped, country payment facts (brief §4.2/§4.3). */
export const IBAN_CONTENT_DATE = "2026-10-09";
/**
 * /compare/[slug], /banks/[slug] and every /companies/[slug] profile without a
 * published review — round-3: lead-share figures, measured company figures,
 * provider counts (brief §4.3).
 */
export const COMPARISON_CONTENT_DATE = "2026-10-09";

/** /companies/[slug]: a published review carries its own date; a profile is the template's, or its own when rewritten. */
export function companyContentDate(review?: { updatedAt: string; publishSections?: boolean }, slug?: string): string {
  if (review?.publishSections) return review.updatedAt;
  return slug ? familyPageDate(`/companies/${slug}`, COMPARISON_CONTENT_DATE) : COMPARISON_CONTENT_DATE;
}
/**
 * A family page whose own content changed after its family's date. Bumping
 * the family would date every sibling that did not change; leaving it would
 * understate this page. The page and its lastmod both read familyPageDate().
 */
const FAMILY_PAGE_UPDATED: Record<string, string> = {
  "/iban/ireland": "2026-10-29",            // round-4 §1.4: bank codes, Ulster Bank/KBC exits, SEPA Article 9, sources
  "/iban/denmark": "2026-10-29",            // round-4 §1.4: reg.nr., ERM II peg, NemKonto, FO/GL IBANs, sources
  "/iban/finland": "2026-10-29",            // round-4 §1.4: bank identifiers (the FI12/FI50/FI34 claim was wrong), RF reference, sources
  "/iban/spain": "2026-10-29",              // round-4 §1.4: CCC control digits, Bizum, sources
  "/iban/pakistan": "2026-12-18",           // SEO audit: four bank codes corrected from swift-codes.json (HABB is HBL; Bank Al Habib BAHL, Allied ABPA, Meezan MEZN, Habib Metropolitan MPBL)
  "/cash-out/india": "2026-12-18",          // Bitcoin route 8.7-8.9% above mid-market: a taxed local premium (1% TDS, 30% on gains), not a rebate
  "/swift-codes/united-states": "2026-10-29", // round-4 §1.4: routing vs SWIFT, credit-union correspondents, Fedwire/CHIPS/FedNow
  "/swift-codes/india": "2026-10-29",       // round-4 §1.4: IFSC structure, NRE/NRO, purpose reporting, sources
  "/iban/uk": "2026-10-18",                 // UK in SEPA after Brexit, sources, four FAQs
  "/swift-codes/ireland": "2026-10-18",     // CAT gift tax, Verification of Payee, Ulster Bank and KBC balances
  "/banks/barclays": "2026-10-18",          // Barclays' published charges, four FAQs
  "/banks/lloyds": "2026-10-18",            // Lloyds' published charges, four FAQs
  "/compare/wise-vs-revolut": "2026-10-18", // rewritten from each company's own pages
  "/compare/wise-vs-remitly": "2026-12-18", // Wise's no-markup claim attributed beside our median; garbled Trustpilot sentence
  "/compare/remitly-vs-paypal": "2026-10-18",     // pair note: where the money goes, refunds, licences
  "/compare/remitly-vs-moneygram": "2026-10-18",  // pair note: collecting and cancelling
  "/compare/remitly-vs-taptap-send": "2026-10-18", // pair note: UK safeguarding; TapTap cash pickup corrected
  "/compare/revolut-vs-hsbc": "2026-10-18",       // pair note: banking licences; Revolut's plan fees corrected
  "/compare/paypal-vs-revolut": "2026-10-18",     // Revolut's plan fees corrected
  "/compare/paypal-vs-western-union": "2026-10-18", // pair note: fraud warnings, FTC order, cancelling; own FAQs
  "/compare/paypal-vs-worldremit": "2026-10-18",  // decision note: send-only PayPal accounts, WorldRemit partner payouts
  "/compare/wise-vs-xoom": "2026-10-18",
  "/compare/western-union-vs-xoom": "2026-10-18",
  "/compare/revolut-vs-xoom": "2026-10-18",
  "/compare/xe-vs-moneygram": "2026-10-18",
  "/compare/xe-vs-paypal": "2026-10-18",
  "/compare/xe-vs-xoom": "2026-10-18",
  "/compare/xe-vs-revolut": "2026-10-18",
  "/compare/worldremit-vs-xoom": "2026-10-18",
  "/compare/remitly-vs-revolut": "2026-10-18",
  "/compare/western-union-vs-worldremit": "2026-10-18",
  "/compare/xe-vs-western-union": "2026-10-18",
  "/compare/xe-vs-worldremit": "2026-10-18",
  "/compare/revolut-vs-western-union": "2026-10-18",
  "/compare/moneygram-vs-revolut": "2026-10-18",
  "/compare/revolut-vs-worldremit": "2026-10-18",
  "/compare/boss-money-vs-remitly": "2026-10-18",
  "/compare/chase-vs-wells-fargo": "2026-10-18", // both banks' published wire fees replace hand-typed fees and markups
  "/compare/wise-vs-westpac": "2026-10-18",      // Westpac's published fee table replaces "$8-$20"
  "/compare/chase-vs-revolut": "2026-10-18",      // decision note: Chase wires vs Revolut's partner banks (OCC, FDIC)
  "/swift-codes/netherlands": "2026-10-18",       // name check, DNB register, instant payments
  "/swift-codes/france": "2026-10-18",            // REGAFI, the payee check and SWIFT wires, overseas BIC letters
  "/companies/natwest": "2026-10-18",
  "/companies/nationwide": "2026-10-18",
  "/companies/westpac": "2026-10-18",
  "/companies/commonwealth-bank": "2026-10-18",
  "/companies/lloyds": "2026-10-18",
  "/companies/anz": "2026-10-18",
  "/companies/santander": "2026-10-18",
  "/companies/profee": "2026-10-18",
  "/companies/moneycorp": "2026-10-18",
  "/companies/wells-fargo": "2026-10-18",
  "/companies/td-bank": "2026-10-18",
  "/companies/barclays": "2026-10-18",
  "/companies/fairfx": "2026-10-18",
  "/companies/transfergo": "2026-10-18",
  "/companies/hsbc": "2026-10-18",
  "/companies/chase": "2026-10-18",
  "/companies/pnb-europe": "2026-10-18",
  "/companies/rbs": "2026-10-18",
  "/companies/revolut": "2026-10-18",            // verdict: Revolut's own rate, plan allowances and weekend fee
  "/companies/western-union": "2026-12-18",      // questions answered from our quotes (fees to India/Mexico, vs Wise, cash, first-transfer offer)
  "/companies/taptap-send": "2026-12-18",        // questions answered from our quotes (fees, vs Western Union, speed, coverage, referrals)
  "/iban/greenland": "2026-10-18",
  "/iban/faroe-islands": "2026-10-18",
  "/iban/liechtenstein": "2026-10-18",
  "/iban/monaco": "2026-10-18",
  "/iban/vatican-city": "2026-10-18",
  "/iban/gibraltar": "2026-10-18",
  "/iban/slovenia": "2026-10-18",
  "/iban/san-marino": "2026-10-18",
  "/iban/timor-leste": "2026-10-18",
  "/iban/british-virgin-islands": "2026-10-18",
  "/iban/estonia": "2026-10-18",
  "/iban/azerbaijan": "2026-10-18",
  "/iban/kazakhstan": "2026-10-18",
  "/iban/malta": "2026-10-18",
  "/iban/guatemala": "2026-10-18",
  "/iban/dominican-republic": "2026-10-18",
  "/iban/bosnia-and-herzegovina": "2026-10-18",
  "/iban/iceland": "2026-10-18",
  "/iban/el-salvador": "2026-10-18",
  "/iban/lebanon": "2026-10-18",
  "/iban/costa-rica": "2026-10-18",               // SINPE, Pagos al Exterior, SINPE Móvil
  "/iban/lithuania": "2026-10-18",                // CENTROlink, Verification of Payee, litas
  "/iban/slovakia": "2026-10-18",                 // payment symbols, SIPS and TIPS
  "/iban/serbia": "2026-10-18",                   // in SEPA since May 2026; NBS IPS; dinar accounts
  "/iban/andorra": "2026-10-18",                  // in SEPA (EPC list), was shown as not
  "/iban/albania": "2026-10-18",
  "/iban/montenegro": "2026-10-18",
  "/iban/north-macedonia": "2026-10-18",
  "/iban/moldova": "2026-10-18",
};

/** A family page's date: its own when it changed after the family's. */
export function familyPageDate(path: string, familyDate: string): string {
  const own = FAMILY_PAGE_UPDATED[path];
  return own && own > familyDate ? own : familyDate;
}

/** /send-money/[corridor] — round-3: H1 pair spacing, indicative quotes unranked, 3-provider title rule, eligible-only rails. */
export const CORRIDOR_CONTENT_DATE = "2026-10-09";
/** /exchange-rates/history/[pair] — month-by-month ranges and policy-decision table (brief §4.2). */
export const RATE_HISTORY_CONTENT_DATE = "2026-11-15"; // rate-by-date table + date lookup; 2026-10-09: month-by-month ranges, policy table
/** /cash-out/[country] — corridor pills follow rule 14; sibling cash-out guides linked. */
export const CASH_OUT_CONTENT_DATE = "2026-10-09";

// ── Single pages ──

const PAGE_UPDATED = {
  "/business": "2026-10-29",                 // round-4 §0.3: descriptive H1, how to compare, feature-matrix summary, byline
  "/research": "2026-12-13",                 // 2026 Wrapped listed first; 2026-10-29 round-4 §0.3: byline, update cadence per dataset, how to cite
  "/exchange-rates": "2026-10-29",           // round-4 §0.3: major pairs table, 30-day change, ECB and Fed sources
  "/exchange-rates/history": "2026-10-29",   // round-4: open history pairs linked; twelve-month range table
  "/swift-codes": "2026-10-29",              // round-4 §0.3: country table, directory examples, source and date
  "/iban": "2026-10-29",                     // round-4 §0.3: format table for every country, registry sources
  "/cash-out": "2026-12-18",                 // India card: "above mid-market, before tax", not "(rebate)"; 2026-09-25: round-2 technical SEO brief
  "/tools": "2026-10-29",                    // round-4 §0.3: how each tool calculates, worked examples, sources
  "/tools/us-remittance-tax": "2026-10-09",  // per-page see-also line (brief §5.3)
  "/tools/fx-markup-checker": "2026-10-09",  // per-page see-also line (brief §5.3)
  "/tools/salary-abroad": "2026-10-09",      // per-page see-also line (brief §5.3)
  "/guides": "2026-10-29",                   // round-4 §0.3: H1, how guides are written, start here, topic notes
  "/companies": "2026-10-29",                // round-4 §0.3: measured ranking of the major providers
  "/news": "2026-10-29",                     // round-4: section policy; only items open to Google listed
  "/compare": "2026-10-29",                  // round-4 §0.3: measured head-to-head table; sponsored block below content
  "/travel": "2026-09-26",                   // destination summaries no longer repeated
  "/remittance-cost-index": "2026-12-18",    // crypto "recipient gains" table: parallel-market currencies only (PLN at 9% above mid led it); 2026-12-07: November edition of the monthly price report; 2026-11-15: monthly report section + CSV; 2026-10-29: journalists' summary, chart, CSV, method
  "/alternatives": "2026-09-20",             // published
  "/currency-converter": "2026-10-18",       // popular-pair rates shown instead of an sr-only block
  "/methodology": "2026-12-14",              // "a rate without a fee": rate-only rows (NALA feed) shown, unranked
  "/how-we-review": "2026-12-18",            // 2026-12-18: Western Union's featured block (home, company reviews; every country); Western Union's Q1 2027 sponsored card named (from sponsorships.ts), its video and its $0 first-transfer offer; 2026-10-18: referral fees and sponsored placement; quotes shown but not ranked
  "/editorial-policy": "2026-10-29",         // quotes "collected", not "refreshed", every 6 hours
  "/privacy-policy": "2026-12-18",           // 2026-12-18: sponsored placements' view pixel (Impact); 2026-12-13: key counts apply a daily limit, a deleted key stops working; 2026-12-07: Data API keys: what is kept, usage counts (120 days), key email; 2026-11-15: waitlist section; 2026-10-20: consent where required, Clarity, browser extension
  "/developers": "2026-12-13",               // 2026-12-13: key required, emailed only, 100 a day per free key; 2026-12-07: free API keys (form, FAQ, access field); 2026-11-15 published: docs, live demo, planned pricing, waitlist
  "/terms": "2026-09-20",
  "/corrections": "2026-10-18",              // log brought up to date: September–October corrections
  "/disclaimer": "2026-10-17",               // what we are and are not; regulator check; data caveats as prose
  "/cookies": "2026-12-18",                  // 2026-12-18: sponsor view pixel (Impact); consent asked where required, GPC honoured, page-view tally; Clarity cookies listed; smc_ext_* storage
  "/guides/best-apps-to-send-money-from-us-2026": "2026-10-28",
  "/guides/best-day-to-send-money-abroad": "2026-10-28", // editorial dates (round-4 §2.1); its data range is printed beside it
  "/guides/fx-cost-vs-purchasing-power": "2026-10-28", // editorial dates (round-4 §2.1); its figures carry their own "as of" date
  "/guides/are-money-transfer-promotions-worth-it": "2026-12-07", // published; its data window is printed beside it
  "/wrapped/2026": "2026-12-13",               // published; data to 2026-12-11, printed beside every figure
} as const;

export type DatedPage = keyof typeof PAGE_UPDATED;

/** The content date of one page (yyyy-mm-dd). */
export function pageUpdated(path: DatedPage): string {
  return PAGE_UPDATED[path];
}

/**
 * The date a submitted URL's page shows, when it shows one — sitemap.ts uses
 * it as that URL's lastmod. Travel guides and company reviews carry their own
 * date in the data, which the caller looks up (this file imports no dataset).
 */
export function shownContentDate(
  path: string,
  travelDate?: (slug: string) => string | undefined,
  companyReview?: (slug: string) => { updatedAt: string; publishSections?: boolean } | undefined,
): string | undefined {
  if (path in PAGE_UPDATED) return PAGE_UPDATED[path as DatedPage];
  if (path.startsWith("/swift-codes/")) return familyPageDate(path, SWIFT_CONTENT_DATE);
  if (path.startsWith("/iban/")) return familyPageDate(path, IBAN_CONTENT_DATE);
  if (path.startsWith("/compare/") || path.startsWith("/banks/")) return familyPageDate(path, COMPARISON_CONTENT_DATE);
  if (path.startsWith("/companies/")) {
    const slug = path.slice("/companies/".length);
    return companyContentDate(companyReview?.(slug), slug);
  }
  if (path.startsWith("/exchange-rates/history/")) return RATE_HISTORY_CONTENT_DATE;
  if (path.startsWith("/cash-out/")) return familyPageDate(path, CASH_OUT_CONTENT_DATE);
  if (path.startsWith("/travel/")) return travelDate?.(path.slice("/travel/".length));
  return undefined;
}

/** "October 9, 2026" for a yyyy-mm-dd day, the same on server and client. */
export function longDay(isoDay: string): string {
  return new Date(`${isoDay.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
