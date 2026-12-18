import Link from "@/components/EligibleLink";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import Card from "@/components/Card";
import Breadcrumb from "@/components/Breadcrumb";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { breadcrumbSchema } from "@/lib/structured-data";
import { CASHOUT_COUNTRIES } from "@/data/cashout-countries";
import { getCountryOfframps } from "@/lib/crypto-rails";
import { robotsFor } from "@/lib/seo-indexing";
import { PageByline } from "@/components/PageByline";
import { EDITORIAL_AUTHOR_SLUG, longDay, pageUpdated } from "@/lib/content-dates";
import { setLinkSource } from "@/lib/link-eligibility";

export const revalidate = 21600;

const SITE_URL = "https://sendmoneycompare.com";
const TITLE = "Cash Out Crypto by Country — Cheapest USDT/USDC Off-Ramp (2026)";
const DESCRIPTION =
  "Which exchange converts your USDT, USDC or Bitcoin to local currency at the lowest all-in cost — country by country, with live data. Free, no signup.";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: TITLE,
    description: DESCRIPTION,
    // 2026-09-24: opened by the round-2 freelance brief (owner decision) —
    // robots now comes from routeIsIndexable(), the same predicate that drives
    // the X-Robots-Tag header and sitemap membership.
    robots: locale === "en" ? robotsFor("/cash-out") : { index: false, follow: true },
    alternates: getAlternates("cash-out", locale),
    openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/cash-out`, type: "website",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

export default async function CashOutHubPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  setLinkSource("/cash-out"); // Bing-only pages may link each other (link-eligibility.ts)

  const cards = CASHOUT_COUNTRIES.map((c) => {
    const offramps = getCountryOfframps(c.currency, 1000);
    return { c, best: offramps[0]?.rail ?? null, exchangeCount: offramps.length };
  }).filter((x) => x.best); // only countries with live data
  const collectedDay = cards.map((x) => x.best!.dateCollected).filter(Boolean).sort().at(-1);

  const breadcrumbs = breadcrumbSchema([
    { name: "Home", href: "/" },
    { name: "Cash out crypto", href: "/cash-out" },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />

      <section className="bg-[var(--color-surface)] pt-8 pb-6 border-b border-[var(--color-outline)]">
        <Container>
          <Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Cash out crypto" }]} />
          <div className="max-w-3xl mt-4">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--color-on-surface)] tracking-tight text-balance">
              Cash out crypto by country
            </h1>
            <p className="mt-3 text-lg text-[var(--color-on-surface-variant)]">
              Sending money abroad over stablecoins only pays off if the recipient can convert it cheaply. These
              guides answer one question with live data: <strong>which exchange turns USDT, USDC or Bitcoin into
              local currency at the lowest all-in cost right now</strong> — plus how the cash-out works and the local
              tax reality.
            </p>
            {/* Round-3 QA item 7: author and the hub's content date; the
                off-ramp quotes' own collection day is the data line. */}
            <div className="mt-4">
              <PageByline
                authorSlug={EDITORIAL_AUTHOR_SLUG}
                updated={pageUpdated("/cash-out")}
                cadence={collectedDay ? `Off-ramp quotes collected ${longDay(collectedDay)}` : null}
              />
            </div>
          </div>
        </Container>
      </section>

      <section className="py-8">
        <Container>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cards.map(({ c, best, exchangeCount }) => (
              <Card key={c.slug} href={`/cash-out/${c.slug}`} className="h-full">
                <div className="flex items-center gap-2">
                  <span className="text-2xl leading-none">{c.flag}</span>
                  <h2 className="text-lg font-bold text-[var(--color-on-surface)]">{c.country}</h2>
                </div>
                <p className="mt-2 text-sm text-[var(--color-on-surface-variant)]">
                  Cheapest to {c.currency}:{" "}
                  <strong>{best!.offRamp}</strong> at{" "}
                  <strong className={best!.feePercent <= 0 && !c.premiumNote ? "text-[var(--color-success-dark)]" : ""}>
                    {best!.feePercent <= 0
                      ? c.premiumNote
                        ? `${Math.abs(best!.feePercent).toFixed(2)}% above mid-market, before tax`
                        : `+${Math.abs(best!.feePercent).toFixed(2)}% (rebate)`
                      : `${best!.feePercent.toFixed(2)}%`}
                  </strong>
                </p>
                <p className="mt-1 text-xs text-[var(--color-on-surface-muted)]">
                  {exchangeCount} exchange{exchangeCount > 1 ? "s" : ""} tracked · via {best!.chainName}
                </p>
                <span className="mt-3 inline-block text-sm font-semibold text-[var(--color-primary)]">
                  See {c.country} off-ramps →
                </span>
              </Card>
            ))}
          </div>
          <p className="mt-6 text-sm text-[var(--color-on-surface-variant)] max-w-3xl">
            Not into crypto? <Link className="underline" href="/send-money">Compare 60+ money-transfer providers →</Link> ·{" "}
            <Link className="underline" href="/remittance-cost-index">See the full crypto-vs-bank cost index →</Link>
          </p>
        </Container>
      </section>
    </>
  );
}
