import Link from "@/components/EligibleLink";
import { robotsFor } from "@/lib/seo-indexing";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import Card from "@/components/Card";
import SectionHeader from "@/components/SectionHeader";
import PrimaryButton from "@/components/PrimaryButton";
import CircleFlag from "@/components/CircleFlag";
import { wiseCountries, getSepaCountries } from "@/data/wise-iban";
import { ibanStructures } from "@/data/iban";
import { ibanComparison } from "@/lib/iban-comparison";
import { isLinkEligible } from "@/lib/link-eligibility";
import IbanChecker, { type IbanCheckerCountry } from "@/components/IbanChecker";
import { getCountryByAlpha2 } from "@/data/countries";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { PageByline } from "@/components/PageByline";
import { getAuthor } from "@/data/authors";
import type { Metadata } from "next";
import { pageUpdated } from "@/lib/content-dates";

// Last edit to what this page says, not to its metadata or robots — bump it
// when the content changes, never on a deploy. The IBAN formats come from a
// March 2026 scrape that does not refresh and the hub shows no quotes, so
// neither quoteDataDate (what /iban/[slug] passes) nor PageByline's "every 6
// hours" cadence is true here. The registry line is: see /iban/[slug].
// Lives in content-dates.ts so sitemap.ts submits the same day (check:lastmod).
const IBAN_HUB_UPDATED = pageUpdated("/iban");
// When our copy of the registry's format list (src/data/scraped/iban-structures.json)
// was last changed — its git history. Printed under the table, never a build date.
const IBAN_FORMATS_AS_OF = "2026-03-14";
const IBAN_AUTHOR_SLUG = "awais-imran";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "iban" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    keywords: t("metaKeywords"),
    alternates: getAlternates("iban", locale),
    // 2026-09-20: indexability is measured — robotsFor() consults the
    // duplication-derived allowlist. See scripts/build-indexable-routes.ts.
    robots: robotsFor("/iban"),
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: "https://sendmoneycompare.com/iban",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

const regionMap: Record<string, string[]> = {
  "Western Europe": ["GB", "DE", "FR", "NL", "BE", "LU", "AT", "CH", "LI", "IE", "MC"],
  "Southern Europe": ["ES", "IT", "PT", "GR", "MT", "SM", "VA", "AD", "GI"],
  "Northern Europe": ["SE", "DK", "NO", "FI", "IS", "EE", "LT", "LV", "FO", "GL"],
  "Eastern Europe": ["PL", "CZ", "SK", "HU", "RO", "BG", "HR", "SI", "RS", "BA", "ME", "MK", "XK", "AL", "MD", "UA"],
  "Middle East": ["AE", "SA", "QA", "KW", "BH", "JO", "LB", "IL", "TR"],
  "Africa": ["EG", "MR"],
  "Central & South America": ["BR", "CR", "DO", "GT", "SV"],
  "Asia & Pacific": ["PK", "KZ", "GE", "AZ", "TL"],
  "Caribbean": ["VG"],
};

/**
 * What the checker needs per country, projected server-side so the client gets
 * 89 small rows rather than the format and bank datasets. Length comes from the
 * iban.com registry list (89 countries); the page link and the comparison
 * route from the 66 countries with an IBAN page.
 */
const CHECKER_COUNTRIES: IbanCheckerCountry[] = ibanStructures.map((s) => {
  const page = wiseCountries.find((c) => c.countryCode === s.code && c.slug);
  const pageHref = page ? `/iban/${page.slug}` : null;
  return {
    code: s.code,
    name: s.country,
    length: s.length,
    pageHref: pageHref && isLinkEligible(pageHref) ? pageHref : null,
    compareHref: page ? (ibanComparison(page.slug!, page.currency)?.href ?? null) : null,
  };
});

/** Primary sources, followed (CLAUDE.md SEO conventions). */
const SOURCE_LINK = "text-[var(--color-primary)] underline underline-offset-2 hover:no-underline";

/** "DE89 3704 0044 0532 0130 00": the print format, groups of four. */
const printFormat = (iban: string) => iban.replace(/(.{4})/g, "$1 ").trim();

/** Every country in the format list, by name, with its page when it has one. */
const FORMAT_ROWS = ibanStructures
  .map((s) => {
    const page = wiseCountries.find((c) => c.countryCode === s.code && c.slug);
    // The format list's own names read as people write them ("United Kingdom",
    // "Moldova"); the two that do not are spelled out here.
    const name = ({ VA: "Vatican City", VG: "British Virgin Islands" } as Record<string, string>)[s.code] ?? s.country;
    return { ...s, name, href: page ? `/iban/${page.slug}` : null };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
const SHORTEST = [...FORMAT_ROWS].sort((a, b) => a.length - b.length)[0];
const LONGEST = [...FORMAT_ROWS].sort((a, b) => b.length - a.length)[0];

// Same rule as /iban/[slug]: the ISO list's official names ("United Kingdom
// of Great Britain and Northern Ireland (the)") printed on the hub's cards,
// re-cased word by word into "… Northern Ireland (the)" (UI audit 2026-12-13).
const SHORT_COUNTRY_NAMES: Record<string, string> = {
  GB: "United Kingdom",
  MK: "North Macedonia",
  VG: "British Virgin Islands",
  VA: "Vatican City",
  MD: "Moldova",
  PS: "Palestine",
};

function getCountryName(code: string, slug: string): string {
  if (SHORT_COUNTRY_NAMES[code]) return SHORT_COUNTRY_NAMES[code];
  const country = getCountryByAlpha2(code);
  if (country) {
    return country.country.replace(/\s*\([^)]*\)/g, "").trim();
  }
  return slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export default async function IbanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "iban" });
  const sepaCountries = getSepaCountries();
  const author = getAuthor(IBAN_AUTHOR_SLUG);
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": "https://sendmoneycompare.com/iban#webpage",
    url: "https://sendmoneycompare.com/iban",
    name: t("metaTitle"),
    description: t("subheading", { count: wiseCountries.length }),
    dateModified: IBAN_HUB_UPDATED,
    isPartOf: { "@id": "https://sendmoneycompare.com/#website" },
    publisher: { "@id": "https://sendmoneycompare.com/#organization" },
    ...(author && {
      author: {
        "@type": "Person",
        "@id": `https://sendmoneycompare.com/about/${author.slug}#person`,
        name: author.name,
        url: `https://sendmoneycompare.com/about/${author.slug}`,
        jobTitle: author.role,
        ...(author.linkedin && { sameAs: [author.linkedin] }),
      },
    }),
  };
  const sorted = [...wiseCountries].sort((a, b) => {
    const nameA = getCountryName(a.countryCode, a.slug);
    const nameB = getCountryName(b.countryCode, b.slug);
    return nameA.localeCompare(nameB);
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(pageSchema).replace(/</g, "\\u003c") }}
      />
      {/* Hero */}
      <section className="bg-[var(--color-surface)] pt-12 pb-8 border-b border-[var(--color-outline)]">
        <Container>
          <div className="text-center mb-6">
            <h1 className="text-4xl md:text-h0 font-normal text-[var(--color-on-surface)] leading-tight tracking-[-0.5px]">
              {t.rich("heading", {
                highlight: (chunks) => <span className="text-[var(--color-primary)]">{chunks}</span>,
              })}
            </h1>
            <p className="text-base text-[var(--color-on-surface-variant)] mt-3 max-w-xl mx-auto">
              {t("subheading", { count: wiseCountries.length })}
            </p>
            {/* The hub was the one IBAN page with no named human behind it;
                /iban/[slug] has carried PageByline since the Sep 2026 brief. */}
            <div className="flex justify-center mt-4">
              <PageByline authorSlug={IBAN_AUTHOR_SLUG} updated={IBAN_HUB_UPDATED} cadence="IBAN formats match the SWIFT IBAN Registry" />
            </div>
          </div>

          {/* Quick stats */}
          <div className="flex flex-wrap justify-center items-center gap-x-8 gap-y-3 text-2sm text-[var(--color-on-surface-variant)]">
            {[
              // Country guides, not countries: the format table below lists every
              // country that issues IBANs (89), and "69 countries" beside it read
              // as a contradiction (UI audit 2026-12-13).
              `${wiseCountries.length} country guides`,
              `${sepaCountries.length} SEPA members`,
              `${wiseCountries.reduce((s, c) => s + c.banks.length, 0)}+ banks listed`,
              "Real IBAN examples",
            ].map((item) => (
              <span key={item} className="flex items-center gap-1.5">
                <span className="text-[var(--color-success)]" aria-hidden="true">✓</span>
                {item}
              </span>
            ))}
          </div>
        </Container>
      </section>

      {/* IBAN checker — the tool the guides and the header link promise. */}
      <section className="pt-10">
        <Container>
          <div className="max-w-3xl">
            <IbanChecker countries={CHECKER_COUNTRIES} source="iban_hub" />
          </div>
        </Container>
      </section>

      {/* Round-4 brief §0.3 (worksheet 04): a server-rendered format table for
          every country, with its source and the date of our copy. */}
      <section className="py-10" aria-labelledby="iban-format-table">
        <Container>
          <h2 id="iban-format-table" className="text-h4 font-normal text-[var(--color-on-surface)] mb-2">
            IBAN format by country: length, example and SEPA membership
          </h2>
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-5 max-w-3xl leading-relaxed">
            {`${FORMAT_ROWS.length} countries issue IBANs. Every IBAN in a country has the same length, from ${SHORTEST.length} characters in ${SHORTEST.name} to ${LONGEST.length} in ${LONGEST.name}, so a number of the wrong length is wrong before any check digit is tested. The example shows the layout: the country code and two check digits first, then the domestic bank code and account number. A transfer in euros between SEPA countries goes to the IBAN alone.`}
          </p>
          <div className="overflow-x-auto rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)]">
            <table className="w-full text-2sm">
              <thead>
                <tr className="bg-[var(--color-surface-dim)] text-left text-[var(--color-on-surface-variant)]">
                  <th scope="col" className="px-4 py-2.5 font-medium">Country</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Code</th>
                  <th scope="col" className="px-4 py-2.5 font-medium text-right">Length</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">SEPA</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Example (print format)</th>
                </tr>
              </thead>
              <tbody>
                {FORMAT_ROWS.map((row) => (
                  <tr key={row.code} className="border-t border-[var(--color-outline)]">
                    <td className="px-4 py-2">
                      {row.href ? (
                        <Link href={row.href} hub="/iban" className="text-[var(--color-primary)] hover:underline">{row.name}</Link>
                      ) : (
                        row.name
                      )}
                    </td>
                    <td className="px-4 py-2 text-[var(--color-on-surface-variant)]">{row.code}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{row.length}</td>
                    <td className="px-4 py-2">{row.sepa ? "Yes" : "No"}</td>
                    <td className="px-4 py-2 font-mono text-xs whitespace-nowrap">{printFormat(row.ibanExample)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-[var(--color-on-surface-variant)] mt-3 max-w-3xl leading-relaxed">
            Lengths follow the{" "}
            <a href="https://www.swift.com/standards/data-standards/iban-international-bank-account-number" target="_blank" rel="noopener" className={SOURCE_LINK}>SWIFT IBAN Registry</a>,
            the list SWIFT keeps as registration authority for the{" "}
            <a href="https://www.iso.org/standard/81090.html" target="_blank" rel="noopener" className={SOURCE_LINK}>ISO 13616</a>{" "}
            IBAN standard; SEPA membership follows the European Payments Council&rsquo;s{" "}
            <a href="https://www.europeanpaymentscouncil.eu/document-library/other/epc-list-sepa-scheme-countries" target="_blank" rel="noopener" className={SOURCE_LINK}>list of SEPA scheme countries</a>.
            {` Our copy of the format list is as of ${new Date(`${IBAN_FORMATS_AS_OF}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. Examples are published sample numbers that show the layout; never send money to one.`}
          </p>
        </Container>
      </section>

      {/* All Countries A-Z — collapsed: this is a flat duplicate of the
          "Browse by region" section below (same country set, linked once
          each there). Collapsing avoids linking every IBAN country page
          twice from one hub while keeping the A–Z list crawlable. */}
      <section className="py-10">
        <Container>
          <details className="group">
            <summary className="flex items-center gap-2 cursor-pointer list-none mb-2 hover:text-[var(--color-primary)] transition-colors">
              <SectionHeader title="All countries A–Z" />
              <svg className="w-5 h-5 shrink-0 text-[var(--color-on-surface-variant)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
              </svg>
            </summary>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-4">
              {sorted.map((country) => {
                const name = getCountryName(country.countryCode, country.slug);
                return (
                  <li key={country.countryCode}>
                    <Link href={`/iban/${country.slug}`} hub="/iban" className="text-2sm text-[var(--color-on-surface-variant)] hover:text-[var(--color-primary)] transition-colors">
                      {name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        </Container>
      </section>

      {/* Countries by Region */}
      <section className="py-10 bg-[var(--color-surface-dim)]">
        <Container>
          <SectionHeader title="Browse by region" />
          <div className="space-y-8">
            {Object.entries(regionMap).map(([region, codes]) => {
              const regionCountries = codes
                .map((code) => wiseCountries.find((c) => c.countryCode === code))
                .filter(Boolean);
              if (regionCountries.length === 0) return null;
              return (
                <div key={region}>
                  <h3 className="text-base font-medium text-[var(--color-on-surface)] mb-3">{region}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 [&>*]:min-w-0">
                    {regionCountries.map((country) => {
                      if (!country) return null;
                      const name = getCountryName(country.countryCode, country.slug);
                      return (
                        <Card
                          key={country.countryCode}
                          href={`/iban/${country.slug}`}
                          hub="/iban"
                          className="!p-3 flex items-center gap-3"
                        >
                          <CircleFlag code={country.countryCode} size={20} />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[var(--color-on-surface)] truncate">{name}</p>
                            <p className="text-xs text-[var(--color-on-surface-variant)]">
                              {country.currency} · {country.ibanLength} chars
                            </p>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* SEPA Countries */}
      <section className="py-10">
        <Container>
          <SectionHeader title="SEPA member countries" />
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-6 max-w-2xl">
            The Single Euro Payments Area (SEPA) allows fast, low-cost euro transfers between member countries.
            These {sepaCountries.length} countries support SEPA credit transfers and direct debits.
          </p>
          <div className="grid sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {sepaCountries
              .sort((a, b) => getCountryName(a.countryCode, a.slug).localeCompare(getCountryName(b.countryCode, b.slug)))
              .map((country) => {
                const name = getCountryName(country.countryCode, country.slug);
                return (
                  <Link
                    key={country.countryCode}
                    href={`/iban/${country.slug}`}
                    hub="/iban"
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-[var(--color-outline)] bg-[var(--color-surface)] hover:shadow-[0_1px_6px_rgba(32,33,36,0.18)] transition-shadow text-2sm"
                  >
                    <CircleFlag code={country.countryCode} size={16} />
                    <span className="text-[var(--color-on-surface)] font-medium truncate">{name}</span>
                  </Link>
                );
              })}
          </div>
        </Container>
      </section>

      {/* What is IBAN — SEO content */}
      <section className="py-10 bg-[var(--color-surface-dim)]">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-4">
              {t("whatIsIban")}
            </h2>
            <div className="space-y-4 text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
              <p>
                An <strong className="text-[var(--color-on-surface)]">International Bank Account Number (IBAN)</strong> is
                a standardised format for identifying bank accounts across national borders. It was originally developed to
                facilitate payments within the European Union; our format list covers{" "}{ibanStructures.length}{" "}countries
                that issue one. An IBAN number does not replace your account: it is your domestic bank code and account
                number (the BBAN) with a country code and two check digits added in front, so a bank abroad can route the
                payment and catch a mistyped digit before it is sent.
              </p>
              <p>
                An IBAN consists of up to 34 alphanumeric characters: a two-letter country code, two check digits,
                and the Basic Bank Account Number (BBAN) which includes the domestic bank code and account number.
                The check digits allow a sending bank to validate the account before processing a transfer, reducing
                errors and failed payments.
              </p>
              <p>
                {`IBAN length varies by country, from ${SHORTEST.length} characters in ${SHORTEST.name} to ${LONGEST.length} in ${LONGEST.name} (the table above has every country).`}{" "}
                When sending money internationally, providing the correct IBAN ensures your transfer reaches the
                right account quickly. Incorrect IBANs can result in delays, returned payments, and additional fees.
              </p>

              <h3 className="text-base font-medium text-[var(--color-on-surface)] mt-6 mb-2">
                How to read an IBAN
              </h3>
              <p>
                Every IBAN follows the same pattern. Take the SWIFT IBAN Registry&apos;s German example,{" "}
                <code className="text-xs bg-[var(--color-surface)] px-1 py-0.5 rounded border border-[var(--color-outline)]">DE89 3704 0044 0532 0130 00</code>:
              </p>
              <ul className="list-none space-y-1 pl-0">
                <li><strong className="text-[var(--color-on-surface)]">DE</strong> — two-letter ISO country code (Germany)</li>
                <li><strong className="text-[var(--color-on-surface)]">89</strong> — two check digits, calculated from the rest of the IBAN to catch typos</li>
                <li><strong className="text-[var(--color-on-surface)]">37040044</strong> — eight-digit bank code (Bankleitzahl) identifying the bank</li>
                <li><strong className="text-[var(--color-on-surface)]">0532013000</strong> — ten-digit domestic account number</li>
              </ul>
              <p>
                Spaces shown in the print format (groups of four characters) are for readability only — they are stripped when sending electronically.
              </p>

              <h3 className="text-base font-medium text-[var(--color-on-surface)] mt-6 mb-2">
                How to find your IBAN
              </h3>
              <p>
                Your IBAN appears on your bank statement and in your bank&apos;s app or online banking, usually under
                &ldquo;account details&rdquo;. Your bank can also provide it on request. Each country&apos;s IBAN has a
                fixed length, so the checker at the top of this page can tell you whether a number has the right
                length and check digits for its country code.
              </p>

              <h3 className="text-base font-medium text-[var(--color-on-surface)] mt-6 mb-2">
                IBAN vs SWIFT/BIC code
              </h3>
              <p>
                While an IBAN identifies a specific bank account, a SWIFT/BIC code identifies the bank itself.
                For international transfers, you typically need both. The IBAN ensures the money reaches the right
                account, while the SWIFT code routes the payment to the correct bank. Some countries, like the
                United States, do not use IBANs and rely on routing numbers instead.
              </p>

              <h3 className="text-base font-medium text-[var(--color-on-surface)] mt-6 mb-2">
                Common IBAN mistakes to avoid
              </h3>
              <p>
                The check digits catch a single mistyped character and most swapped pairs, so a typo is usually
                rejected before the payment leaves. What they cannot catch is a valid IBAN that belongs to someone
                else: an old IBAN after a bank merger or account change, a number copied from the wrong document, or
                one sent by a fraudster posing as the recipient. Copy the IBAN from the recipient&apos;s own bank
                details and confirm the account holder&apos;s name, because a payment that reaches the wrong valid
                account is hard to recover.
              </p>

              <h3 className="text-base font-medium text-[var(--color-on-surface)] mt-6 mb-2">
                When do you need an IBAN?
              </h3>
              <p>
                It depends on where the receiving account is, not where the money comes from. If the account is in
                one of the{" "}{ibanStructures.length}{" "}countries that issue IBANs, the sender needs that IBAN —
                even when paying from the US or Canada, where accounts have none. If the account is in a country
                without IBANs, such as the US, Canada, Australia or India, the sender uses the local account details
                and the bank&apos;s SWIFT/BIC code instead. Within SEPA, euro payments — domestic ones included — are
                made to an IBAN.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* CTA */}
      <section className="py-14 bg-[var(--color-surface)]">
        <div className="max-w-lg mx-auto px-6 text-center">
          <h2 className="text-2xl font-normal text-[var(--color-on-surface)] mb-3">
            {t("ctaHeading")}
          </h2>
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-6">
            {t("ctaDescription")}
          </p>
          <PrimaryButton href="/send-money" size="lg">
            {t("ctaButton")}
          </PrimaryButton>
        </div>
      </section>
    </>
  );
}
