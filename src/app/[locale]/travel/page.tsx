import { seoDescription } from "@/lib/seo-title";
import Link from "@/components/EligibleLink";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import Card from "@/components/Card";
import CircleFlag from "@/components/CircleFlag";
import { travelGuides } from "@/data/travel-guides";
import { PageByline } from "@/components/PageByline";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { DEFAULT_OG_IMAGES, getAlternates } from "@/lib/i18n-metadata";
import { robotsFor } from "@/lib/seo-indexing";
import { setLinkSource } from "@/lib/link-eligibility";

export const revalidate = 86400;

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const title = "Travel Guides: Money, eSIM & Culture by Country (2026)";
  const description = seoDescription("Country travel guides from SendMoneyCompare — currency basics, the best way to exchange money, eSIM picks, cash vs card norms, culture dos and don'ts, and practical travel info. Built for travelers who care about not overpaying.");
  const alternates = getAlternates("travel", locale);
  return {
    title,
    description,
    alternates,
    // Its own og tags: without them the page inherited the homepage's (SEO audit 2026-12-18).
    openGraph: { type: "website", title, description, url: alternates.canonical, images: DEFAULT_OG_IMAGES },
    // 2026-09-24: opened by the round-2 freelance brief (owner decision) —
    // robots now comes from routeIsIndexable(), the same predicate that drives
    // the X-Robots-Tag header and sitemap membership.
    robots: locale === "en" ? robotsFor("/travel") : { index: false, follow: true },
  };
}

export default async function TravelHubPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  setLinkSource("/travel"); // Bing-only pages may link each other (link-eligibility.ts)

  const guides = Object.values(travelGuides);

  return (
    <>
      <section className="bg-gradient-to-b from-[var(--color-primary-surface)] to-[var(--color-surface)] py-12">
        <Container>
          <nav aria-label="Breadcrumb" className="text-2sm text-[var(--color-on-surface-variant)] mb-4">
            <Link href="/" className="hover:underline">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-[var(--color-on-surface)]">Travel</span>
          </nav>
          <h1 className="text-h1 font-semibold text-[var(--color-on-surface)] leading-tight mb-3">
            Travel guides: money, eSIM & culture
          </h1>
          <p className="text-md text-[var(--color-on-surface-variant)] max-w-2xl">
            Plan a smarter trip. For each country we cover the currency (with note images), where to exchange at the best rate, eSIM options with current prices, cultural dos and don&rsquo;ts, visa rules, and typical daily budgets. Built by the team behind SendMoneyCompare — so the money advice is grounded in real rate data, not travel-guide boilerplate.
          </p>
          {/* Round-3 QA item 7: the hub named no author and no date. Each guide
              prints its own date; this one is the hub's (and its lastmod). */}
          <div className="mt-4">
            <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated("/travel")} cadence={null} />
          </div>
        </Container>
      </section>

      <section className="py-10">
        <Container>
          <div className="max-w-3xl mb-8 space-y-3 text-sm text-[var(--color-on-surface-variant)]">
            <h2 className="text-h4 text-[var(--color-on-surface)]">Choose a guide for each stop on your itinerary</h2>
            <p>Start with the country where you will spend, even if your flight connects elsewhere. Each destination guide brings its currency, payment access and connectivity information together so you can plan the first day before departure.</p>
            <p>For a trip spanning several countries, make a separate cash and card plan for each stop. Keep arrival transport and a backup payment method on the checklist; a useful card abroad is not a reason to assume every small purchase can be paid electronically. Open the country guide for the details that apply to that leg of the journey.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {guides.map((g) => (
              <Card key={g.slug} href={`/travel/${g.slug}`}>
                <div className="flex items-center gap-3 mb-3">
                  <CircleFlag code={g.countryCode} size={40} />
                  <div>
                    <h2 className="font-semibold text-[var(--color-on-surface)]">{g.countryName}</h2>
                    <p className="text-2xs text-[var(--color-on-surface-variant)]">
                      {g.currencyName} ({g.currencySymbol} {g.currency}) · {g.region}
                    </p>
                  </div>
                </div>
                {/* Practical facts, not the guide's TL;DR: the card printed each
                    country page's quick answer verbatim, so SiteLiner scored this
                    hub 39% duplicate (70% of it shared) on 2026-09-26 and counted
                    the same text against every guide it listed. */}
                <p className="text-2sm text-[var(--color-on-surface-variant)]">
                  Capital {g.capital} · {g.languages.join(", ")} · plug {g.plugTypes.join("/")} · {g.voltage}
                </p>
                <p className="text-2sm text-[var(--color-primary)] mt-3 font-medium">Read guide &rarr;</p>
              </Card>
            ))}
          </div>
          {guides.length < 5 && (
            <p className="text-2sm text-[var(--color-on-surface-variant)] mt-8 text-center italic">
              More countries launching soon — Japan, Turkey, Mexico, UAE, and Vietnam are next.
            </p>
          )}
        </Container>
      </section>
    </>
  );
}
