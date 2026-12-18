/**
 * Banks hub — entry point that links to each per-bank international-transfer
 * cost analysis page. Hub-and-spoke architecture: this page concentrates link
 * equity from corridor and guide pages, then distributes it to the per-bank
 * leaves that earn the long-tail branded queries.
 */
import { seoDescription } from "@/lib/seo-title";
import { COVERAGE } from "@/lib/site-stats";
import { robotsFor } from "@/lib/seo-indexing";
import Image from "next/image";
import Link from "@/components/EligibleLink";
import Container from "@/components/Container";
import Card from "@/components/Card";
import Breadcrumb from "@/components/Breadcrumb";
import { PageByline } from "@/components/PageByline";
import { COMPARISON_CONTENT_DATE, EDITORIAL_AUTHOR_SLUG } from "@/lib/content-dates";
import {
  PILOT_BANKS,
  getBankAggregateStats,
} from "@/lib/bank-comparisons";
import { currencies } from "@/data/providers";
import { DEFAULT_OG_IMAGES, getAlternates } from "@/lib/i18n-metadata";
import type { Metadata } from "next";
import { providerLogo } from "@/lib/provider-logo";
import { setLinkSource } from "@/lib/link-eligibility";

export const revalidate = 21600;

function getCurrencySymbol(code: string): string {
  return currencies.find((c) => c.code === code)?.symbol || code;
}

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const year = new Date().getFullYear();
  return {
    // Was 93 chars: everything after "Compared" was truncated in the SERP, so
    // the bank names it was carrying never rendered anyway. Keep
    // "International" (rule 18): it is the query this Bing earner answers, and
    // 67 chars is inside Bing's ~85. A 2026-10-15 cut to "Bank Transfer Fees"
    // was reverted.
    // 2026-12-07 per-page test (rule 18; every other hub keeps its title): Bing
    // shows this page for "comparing wire transfer fees among major banks" (64
    // impressions, position 2.0, 1 click), "international transfer fees" (81,
    // 7.3) and "compare fees for international wire transfers" (49, 3.0). The
    // title now leads with that phrase and names wire costs at major banks.
    // Judge on those queries' clicks from about 2026-12-28.
    title: `International Transfer Fees at Major Banks: Wire Costs Compared (${year})`,
    description: seoDescription(`How much do major banks really charge for international transfers? Live data showing what HSBC, Wells Fargo, Chase, Lloyds and Barclays customers pay vs Wise, Remitly and specialist providers on the same corridor and amount.`),
    alternates: getAlternates("banks", locale),
    // Its own og tags: without them the page inherited the homepage's
    // (SEO audit 2026-12-18). Same title and description as above.
    openGraph: {
      type: "website",
      title: `International Transfer Fees at Major Banks: Wire Costs Compared (${year})`,
      description: seoDescription(`How much do major banks really charge for international transfers? Live data showing what HSBC, Wells Fargo, Chase, Lloyds and Barclays customers pay vs Wise, Remitly and specialist providers on the same corridor and amount.`),
      url: getAlternates("banks", locale).canonical,
      images: DEFAULT_OG_IMAGES,
    },
    // 2026-09-20: indexability is measured — robotsFor() consults the
    // duplication-derived allowlist. See scripts/build-indexable-routes.ts.
    robots: robotsFor("/banks"),
  };
}

export default async function BanksHubPage() {
  setLinkSource("/banks"); // Bing-only pages may link each other (link-eligibility.ts)
  const banks = Object.values(PILOT_BANKS).map((bank) => {
    const stats = getBankAggregateStats(bank.slug);
    return { bank, stats };
  });

  return (
    <>
      <section className="py-12 bg-gradient-to-b from-[var(--color-primary-surface)] to-[var(--color-surface)]">
        <Container>
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Banks" }]} />
          <div className="max-w-3xl">
            <h1 className="text-h2 md:text-h1 font-normal text-[var(--color-on-surface)] leading-tight">
              Bank International Transfer Fees — Live Cost Data ({new Date().getFullYear()})
            </h1>
            <p className="text-lg text-[var(--color-on-surface-variant)] mt-4 leading-relaxed">
              We collect international transfer quotes from major banks and
              compare them against Wise, Remitly, OFX, and the rest of the{" "}{COVERAGE.providers}{" "}we track on the same
              corridor, same amount, same day. Pick your bank to see exactly what it costs you to
              send money abroad — and how much you&rsquo;d save by switching.
            </p>
            {/* Round-3 QA item 7: a dated byline. The date is the family's
                content date, the same one sitemap.ts gives /banks. */}
            <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={COMPARISON_CONTENT_DATE} cadence={null} />
          </div>
        </Container>
      </section>

      <section className="py-12 bg-[var(--color-surface)]">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-5xl">
            {banks.map(({ bank, stats }) => (
              <Link key={bank.slug} href={`/banks/${bank.slug}`} className="block">
                <Card className="h-full hover:border-[var(--color-primary)] transition-colors">
                  <div className="flex items-start gap-4">
                    <div className="relative w-14 h-14 bg-white rounded-xl border border-[var(--color-outline)] p-1 shrink-0">
                      <Image
                        src={providerLogo(bank.slug)}
                        alt={`${bank.name} logo`}
                        fill
                        className="object-contain p-1.5"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-md font-medium text-[var(--color-on-surface)]">
                        {bank.name}
                      </h2>
                      <p className="text-2sm text-[var(--color-on-surface-variant)] mb-3">
                        {bank.country} · {stats.corridorCount} live corridors
                      </p>
                      {stats.largestLossExample && (
                        <p className="text-sm">
                          <span className="text-[var(--color-on-surface-variant)]">
                            Largest loss vs cheapest provider:
                          </span>{" "}
                          <span className="font-medium text-[var(--color-danger)]">
                            {getCurrencySymbol(stats.largestLossExample.receiveCurrency)}
                            {stats.largestLossExample.lossInReceiveCurrency.toLocaleString(
                              undefined,
                              { maximumFractionDigits: 0 },
                            )}{" "}
                            ({stats.largestLossExample.lossPct.toFixed(1)}%)
                          </span>{" "}
                          <span className="text-[var(--color-on-surface-variant)]">
                            on {getCurrencySymbol(stats.largestLossExample.sendCurrency)}
                            {stats.largestLossExample.sendAmount.toLocaleString()}{" "}
                            {stats.largestLossExample.sendCurrency} →{" "}
                            {stats.largestLossExample.receiveCurrency}
                          </span>
                        </p>
                      )}
                      <p className="text-2sm text-[var(--color-primary)] mt-3">
                        See {bank.name} comparison →
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-10 bg-[var(--color-surface-dim)]">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">
              How we collect this data
            </h2>
            <p className="text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
              Bank quotes come from the Wise comparison API — a public price-comparison feed Wise
              publishes alongside its competitors for regulatory transparency. We scrape it every
              6 hours and store the result. Digital-provider quotes come from a combination of
              direct provider APIs (Wise, OFX, TapTap Send, Instarem, Xoom, Remitly, ACE) and the
              same Wise feed for everything else. The &ldquo;loss vs cheapest&rdquo; calculation is a
              like-for-like compare: same corridor, same amount, same day. We do not edit, smooth,
              or selectively present the numbers.
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
