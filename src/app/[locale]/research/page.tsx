import type { Metadata } from "next";
import PolicyLinks from "@/components/PolicyLinks";
import { getTranslations, setRequestLocale } from "next-intl/server";
import Link from "@/components/EligibleLink";
import Container from "@/components/Container";
import { seoDescription } from "@/lib/seo-title";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { formatLocalDate } from "@/lib/format-date";
import DataProvenance from "@/components/DataProvenance";
import { CONSISTENCY_INDEX } from "@/lib/consistency-index";
import { SENDSCORE_SUMMARY } from "@/lib/sendscore-summary";
import { REMITTANCE_INDEX } from "@/lib/remittance-cost-index";
import { computeBankVsAppIndex } from "@/lib/bank-vs-app-index";
import { AMOUNT_TIER_INDEX } from "@/lib/amount-tier-index";
import weekendMarkup from "@/data/scraped/weekend-markup.json";
import pppIndex from "@/data/scraped/ppp-index.json";
import { readerSavings, periodLabel } from "@/lib/reader-savings";
import { DELIVERY_SPEED, DELIVERY_TESTS, speedStudyFinding } from "@/lib/delivery-speed";
import { offerStudy } from "@/lib/first-transfer-offers";
import { PageByline } from "@/components/PageByline";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { WRAPPED, WRAPPED_PATH, climber, day as wrappedDay, millions, topLeader } from "@/lib/wrapped";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "research" });
  return {
    title: t("metaTitle"),
    description: seoDescription(t("metaDescription")),
    keywords: t("metaKeywords"),
    authors: [{ name: "Ahsan Mukhtar", url: "https://sendmoneycompare.com/about/ahsan-mukhtar" }],
    alternates: getAlternates("research", locale),
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: "https://sendmoneycompare.com/research",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

// ── Live figures ──────────────────────────────────────────────────────────
// Every headline below is read from the dataset it describes, so a study's
// entry on this hub cannot claim a number the study itself no longer shows.
// The alternative — typing the findings into this page — is the failure
// site-stats.ts was written to end.
const weekend = weekendMarkup as {
  generatedAt: string;
  dataRange: { from: string; to: string };
  observations: number;
  snapshots: number;
  weekdayMean: number;
  weekendMean: number;
  weekendDeltaPp: number;
  providers: unknown[];
};
const ppp = pppIndex as { generatedAt: string; countryCount: number; source: string };
const bankVsApp = computeBankVsAppIndex();

const nf = (n: number) => n.toLocaleString("en-US");

interface Study {
  title: string;
  href: string;
  /** The finding, with its numbers. One sentence a reader could quote. */
  finding: string;
  /** What was measured, and over what. */
  basis: string;
  dataAsOf: string;
  /** How often it is rebuilt (round-4 brief §0.3: what, source, update frequency). */
  updates: string;
  csv?: string;
}

// Rebuild cadences, as the workflows run them: the quote archive is collected
// every 6 hours and published once a day (vercel-ignore.sh); the scrape jobs
// rebuild the consistency index, SendScore, weekend and PPP datasets on every
// collection (.github/workflows/scrape.yml); the bank-vs-app, cost index and
// amount-tier figures are computed when the site is built; reader savings and
// delivery speed are built by hand.
const DAILY = "Recomputed from the quote archive on every collection and published daily.";
const AT_PUBLISH = "Recomputed from the latest quotes each time the site is published, which is daily.";

const wrappedTop = topLeader().top;
const wrappedClimber = climber();

const STUDIES: Study[] = [
  {
    title: `${WRAPPED.year} Wrapped: the year in money transfers`,
    href: WRAPPED_PATH,
    finding: `${wrappedTop.name} delivered the most on ${wrappedTop.sharePct}% of the route-days we compared in ${WRAPPED.year}, ${wrappedClimber.name} ${wrappedClimber.moreThanDoubled ? "more than doubled" : "grew"} its share of top payouts (${wrappedClimber.firstHalfPct}% to ${wrappedClimber.secondHalfPct}%), and on ${WRAPPED.rotation.otherThanUsualPct}% of route-days the top payout came from a provider other than the route's usual leader.`,
    basis: `${millions(WRAPPED.scale.quotesRecorded)} quotes recorded every six hours from ${wrappedDay(WRAPPED.window.quotesFrom, true)} to ${wrappedDay(WRAPPED.window.to, true)}, one 100-unit transfer per route, provider and day after the comparison's integrity checks; mid-market closes for the calendar year; readers' choices as shares from Google Analytics.`,
    dataAsOf: WRAPPED.window.to,
    updates: "One edition a year, built by hand from the quote archive; this edition does not change.",
    csv: "/data/wrapped-2026.csv",
  },
  {
    title: "First-transfer offers: value and payback",
    href: "/guides/are-money-transfer-promotions-worth-it",
    finding: `New-customer offers added a median ${offerStudy.headline.large.medianOfferPct.toFixed(2)}% of the amount sent at about $1,000, but in ${Math.round(offerStudy.headline.large.differentProviderPct)}% of comparisons the top offer came from a provider that paid less than the regular-price leader from the second transfer, and the head start was gone after a median ${offerStudy.headline.large.whenDifferent.medianPaybackTransfers} more transfers.`,
    basis: `${nf(offerStudy.totals.quotes)} quotes from ${offerStudy.totals.providers} providers and banks on ${offerStudy.totals.routes} routes, as Monito's comparison pages displayed each provider's new-customer offer beside its standard price, archived daily from ${offerStudy.window.from} to ${offerStudy.window.to}. Checked against Ria's own first-transfer rates.`,
    dataAsOf: offerStudy.generatedAt,
    updates: "Built by hand from the quote archive; this edition does not change until the next one.",
  },
  {
    title: "What comparing saved: reader choices, priced",
    href: "/guides/how-much-can-you-save-comparing-money-transfers",
    finding: `Of ${nf(readerSavings.totals.pricedDecisions)} provider choices readers made on our comparison in ${periodLabel()}, ${Math.round(readerSavings.totals.shareAboveMedian * 100)}% paid more than the median provider on that corridor and day, and the median choice beat the median bank quote by $${(readerSavings.totals.medianVsBankPer1000 ?? 0).toFixed(2)} for each $1,000 sent.`,
    basis: `${nf(readerSavings.totals.decisions)} Google Analytics provider choices across ${readerSavings.totals.corridors} corridors, ${readerSavings.clicksMeta.window.from} to ${readerSavings.clicksMeta.window.to}, each matched to that day's archived quotes for its corridor. Choices that cannot be priced fairly are counted and named, not dropped silently.`,
    dataAsOf: readerSavings.generatedAt,
    updates: "Built by hand from one analytics export; this edition does not change until the next one.",
  },
  {
    title: "Delivery speed: promised vs paid out",
    href: "/guides/fastest-way-to-send-money-internationally",
    finding: speedStudyFinding(),
    basis: `${nf(DELIVERY_SPEED.wise.quotes)} delivery estimates from Wise's own calculator and the times Monito and RemitRoutes publish, archived from ${DELIVERY_SPEED.archive.from} to ${DELIVERY_SPEED.archive.to}, plus ${DELIVERY_TESTS.length} transfers we sent and timed from each app's own status timeline. Everything archived is a promise; the tests time the provider's last step, not the recipient bank's credit.`,
    dataAsOf: DELIVERY_SPEED.generatedAt,
    updates: "Rebuilt by hand when we send and time more transfers or extend the archive.",
    csv: "/data/delivery-speed.csv",
  },
  {
    title: "Provider Consistency Index",
    href: "/provider-consistency",
    finding: `No provider is cheapest everywhere. ${CONSISTENCY_INDEX.rows[0].providerName} is the most frequent winner on ${CONSISTENCY_INDEX.rows[0].corridorsLed} of ${CONSISTENCY_INDEX.comparableCorridors} corridors, and on ${Math.round((CONSISTENCY_INDEX.rotatingCorridors / Math.max(1, CONSISTENCY_INDEX.rotatingCorridors + CONSISTENCY_INDEX.stableCorridors)) * 100)}% of corridors the provider that is cheapest today is not the one that usually wins.`,
    basis: `${nf(CONSISTENCY_INDEX.providerDayObservations)} provider-day observations across ${CONSISTENCY_INDEX.comparableCorridors} corridors with a genuine comparison, over ${CONSISTENCY_INDEX.maxWindowDays} days. A day counts only when two or more providers quoted.`,
    dataAsOf: CONSISTENCY_INDEX.dataAsOf,
    updates: DAILY,
    csv: "/data/provider-consistency.csv",
  },
  {
    title: "Bank vs App Transfer Cost Index",
    href: "/guides/bank-vs-app-transfer-cost-2026",
    finding: `Banks cost ${bankVsApp.bankVsAppMultiple.toFixed(2)}× what specialist apps cost on the same corridors — ${bankVsApp.bankAvgCostPct.toFixed(2)}% of the amount sent against ${bankVsApp.appAvgCostPct.toFixed(2)}%. Against the cheapest provider on the same corridor, a bank transfer loses ${bankVsApp.bankVsCheapestMeanPct.toFixed(2)}% on average.`,
    basis: `${nf(bankVsApp.bankQuoteCount)} bank quotes and ${nf(bankVsApp.appQuoteCount)} specialist quotes at $${nf(bankVsApp.amount)}, across ${bankVsApp.corridorCount} corridors and ${bankVsApp.bankCount} banks.`,
    dataAsOf: bankVsApp.dataAsOf,
    updates: AT_PUBLISH,
    csv: "/data/bank-vs-app-cost.csv",
  },
  {
    title: "Remittance Cost Index",
    href: "/remittance-cost-index",
    finding: `Specialist providers cost an average of $${REMITTANCE_INDEX.avgSpecialistCost.toFixed(2)} in fees and exchange-rate markup on a $1,000 transfer; banks cost $${REMITTANCE_INDEX.avgBankCost.toFixed(2)}.`,
    // Deliberately spells out what this corridor count is. It sits on the same
    // page as the consistency index's 212 "comparable" corridors, and two
    // different corridor totals with no explanation is the mutually-exclusive
    // self-description that site-stats.ts exists to prevent. This one counts
    // corridors carrying any quote at the headline amount; that one counts
    // corridors with two or more providers competing over time.
    basis: `${REMITTANCE_INDEX.providers.length} providers priced across ${nf(REMITTANCE_INDEX.corridorCount)} corridors carrying at least one quote at the headline amount — a wider base than the ${CONSISTENCY_INDEX.comparableCorridors} corridors with a sustained multi-provider record. True total cost = the gap between what a mid-market transfer would deliver and what the provider actually delivers, so it captures the fee and the markup together.`,
    dataAsOf: REMITTANCE_INDEX.dataAsOf,
    updates: AT_PUBLISH,
  },
  {
    title: "Day-of-week FX markup study",
    href: "/guides/best-day-to-send-money-abroad",
    finding: `Weekends are marginally cheaper, not dearer: a mean markup of ${weekend.weekendMean.toFixed(2)}% at weekends against ${weekend.weekdayMean.toFixed(2)}% on weekdays, a difference of ${Math.abs(weekend.weekendDeltaPp).toFixed(3)} percentage points. Which provider you choose is a far larger lever than which day you send.`,
    basis: `${nf(weekend.observations)} quote observations from ${nf(weekend.snapshots)} snapshots of the ${weekend.providers.length} providers in our quote archive (it keeps providers that have since stopped quoting), ${weekend.dataRange.from} to ${weekend.dataRange.to}, corrected for uneven sampling with outliers quarantined rather than dropped silently.`,
    dataAsOf: weekend.generatedAt,
    updates: DAILY,
  },
  {
    title: "Transfer cost by amount",
    href: "/transfer-cost-by-amount",
    finding: `Sending $${AMOUNT_TIER_INDEX.smallAmount} costs ${AMOUNT_TIER_INDEX.meanSmallPct.toFixed(2)}% of the amount against ${AMOUNT_TIER_INDEX.meanHeadlinePct.toFixed(2)}% at $${AMOUNT_TIER_INDEX.headlineAmount.toLocaleString("en-US")}, and the cheapest provider is not the same at both — ${AMOUNT_TIER_INDEX.cheapestSmall?.name} at the smaller amount, ${AMOUNT_TIER_INDEX.cheapestHeadline?.name} at the larger.`,
    basis: `${AMOUNT_TIER_INDEX.providersCompared} providers with ${AMOUNT_TIER_INDEX.minQuotesPerTier}+ usable quotes at both amounts. No $10,000 tier is published — only 11 providers quote at that amount, roughly one per corridor.`,
    dataAsOf: REMITTANCE_INDEX.dataAsOf,
    updates: AT_PUBLISH,
    csv: "/data/transfer-cost-by-amount.csv",
  },
  {
    title: "SendScore",
    href: "/sendscore",
    finding: `Of the ${SENDSCORE_SUMMARY.corridorsScored} corridors where enough providers compete to score one, ${SENDSCORE_SUMMARY.goodOrBetterPct}% currently read "good" or better as a time to send.`,
    basis: `A 0–100 rating from four weighted components, computed from a median of ${SENDSCORE_SUMMARY.medianDaysObserved} days of recorded provider rates per corridor. Single-provider corridors are excluded from the distribution rather than counted as neutral.`,
    dataAsOf: SENDSCORE_SUMMARY.dataAsOf,
    updates: DAILY,
  },
  {
    title: "Transfer cost versus purchasing power",
    href: "/guides/fx-cost-vs-purchasing-power",
    finding: `What a transfer is worth on arrival depends more on local price levels than on the fee. The study pairs our live transfer costs with World Bank PPP conversion factors across ${ppp.countryCount} countries.`,
    basis: `World Bank PPP and GNI indicators, refreshed against live quotes. The interactive version is the salary-abroad calculator.`,
    dataAsOf: ppp.generatedAt,
    updates: "Recomputed on every collection; the World Bank indicators it uses are revised once a year.",
  },
];

const CSV_ENDPOINTS = STUDIES.filter((s) => s.csv);

export default async function ResearchPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-b from-[var(--color-surface)] to-[var(--color-surface-dim)] pt-16 pb-14">
        <Container>
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-3xl sm:text-h2-plus md:text-5xl font-bold text-[var(--color-on-surface)] leading-[1.15] tracking-[-0.5px]">
              Original <span className="text-[var(--color-primary)]">research</span> on money transfer costs, speed and providers
            </h1>
            <p className="text-base md:text-lg text-[var(--color-on-surface-variant)] mt-5 max-w-2xl mx-auto leading-relaxed">
              Every six hours we record what each money transfer provider would actually deliver to a recipient, on
              every corridor we track. The archive behind these studies holds{" "}
              <strong className="text-[var(--color-on-surface)]">{nf(weekend.observations)}</strong> quote observations
              going back to {formatLocalDate(weekend.dataRange.from)}. These {STUDIES.length} datasets are what comes
              out of it — each with its method, its limits, and the figures it actually supports.
            </p>
            <div className="flex justify-center mt-4">
              <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated("/research")} cadence={null} />
            </div>
          </div>
        </Container>
      </section>

      {/* Studies */}
      <section className="py-12">
        <Container>
          <div className="max-w-3xl mx-auto space-y-5">
            {STUDIES.map((s) => (
              <article
                key={s.href}
                className="bg-[var(--color-surface)] border border-[var(--color-outline)] rounded-2xl p-6 shadow-[var(--shadow-sm)]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
                  <h2 className="text-md md:text-lg font-bold text-[var(--color-on-surface)]">
                    <Link href={s.href} className="hover:text-[var(--color-primary)] transition-colors">
                      {s.title}
                    </Link>
                  </h2>
                  <span className="text-2xs text-[var(--color-on-surface-variant)] shrink-0">
                    Data as of <time dateTime={s.dataAsOf}>{formatLocalDate(s.dataAsOf)}</time>
                  </span>
                </div>
                <p className="text-2sm text-[var(--color-on-surface)] leading-relaxed mb-3">{s.finding}</p>
                <p className="text-2xs text-[var(--color-on-surface-variant)] leading-relaxed">{s.basis}</p>
                <p className="text-2xs text-[var(--color-on-surface-variant)] leading-relaxed mt-1.5">{s.updates}</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 mt-4 pt-4 border-t border-[var(--color-outline)]">
                  <Link href={s.href} className="text-2sm font-medium text-[var(--color-primary)] hover:underline">
                    Read the study &rarr;
                  </Link>
                  {s.csv && (
                    <a href={s.csv} className="text-2sm font-medium text-[var(--color-primary)] hover:underline">
                      Download the data (CSV)
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </Container>
      </section>

      {/* Citation + reuse. The on-ramp for journalists and AI assistants: say
          plainly what the licence is and where the raw data is, rather than
          making anyone guess. */}
      <section id="citation" className="py-12 bg-[var(--color-surface-dim)] border-t border-[var(--color-outline)]">
        <Container>
          <div className="max-w-3xl mx-auto">
            <h2 className="text-xl md:text-2xl font-bold text-[var(--color-on-surface)] mb-4">Using this research</h2>
            <div className="space-y-4 text-2sm text-[var(--color-on-surface-variant)] leading-relaxed">
              <p>
                These datasets are published under{" "}
                <a
                  href="https://creativecommons.org/licenses/by/4.0/"
                  className="text-[var(--color-primary)] hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  CC BY 4.0
                </a>
                . Quote the figures, reproduce the tables or build on the data — commercial use included — and cite
                SendMoneyCompare with a link to the study page. Each
                study states the date of the data behind it — please cite that date rather than the date you read it,
                because the figures move with the scrape.
              </p>
              <p>
                <strong className="text-[var(--color-on-surface)]">How to cite.</strong>{" "}
                {`Name the study, its data date and the page, for example: SendMoneyCompare, "${STUDIES[2].title}", data as of ${formatLocalDate(STUDIES[2].dataAsOf)}, https://sendmoneycompare.com${STUDIES[2].href} (CC BY 4.0).`}
              </p>
              <p>
                <strong className="text-[var(--color-on-surface)]">Raw data.</strong>{" "}
                {CSV_ENDPOINTS.length} of these studies publish their underlying table as a CORS-open CSV, so a figure
                can be checked against the row that produced it:{" "}
                {CSV_ENDPOINTS.map((s, i) => (
                  <span key={s.csv}>
                    {i > 0 && ", "}
                    <a href={s.csv!} className="text-[var(--color-primary)] hover:underline">
                      {s.title}
                    </a>
                  </span>
                ))}
                . The quotes behind them are available as JSON through our{" "}
                <Link href="/developers" className="text-[var(--color-primary)] hover:underline">
                  Data API
                </Link>
                , and there is a{" "}
                <Link href="/for-ai" className="text-[var(--color-primary)] hover:underline">
                  public quotes endpoint for AI assistants
                </Link>
                .
              </p>
              <p>
                <strong className="text-[var(--color-on-surface)]">Method and corrections.</strong> How the underlying
                quotes are collected and costs calculated is set out in our{" "}
                <Link href="/methodology" className="text-[var(--color-primary)] hover:underline">
                  methodology
                </Link>
                . Where we have got something wrong and fixed it, it is logged in{" "}
                <Link href="/corrections" className="text-[var(--color-primary)] hover:underline">
                  corrections
                </Link>
                . For questions about a dataset, or a cut of it we do not publish,{" "}
                <Link href="/contact" className="text-[var(--color-primary)] hover:underline">
                  get in touch
                </Link>
                .
              </p>
            </div>
          </div>
          <PolicyLinks current="/research" />
        </Container>
      </section>

      <DataProvenance
        sourcesOnly
        dataAsOf={CONSISTENCY_INDEX.dataAsOf}
        computedFrom="Each dataset is recomputed from the quote archive whenever the archive refreshes. The headline on every card above is read from the dataset it describes rather than written into this page, so a card cannot outlive the finding behind it."
        sources={[
          { label: "SendMoneyCompare quote archive — every provider\u2019s live quotes, recorded every six hours", href: "/methodology" },
          { label: "World Bank PPP conversion factors and GNI indicators", href: "https://data.worldbank.org/indicator/PA.NUS.PPP", external: true },
          { label: "Our methodology and cost definitions", href: "/methodology" },
        ]}
      />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "SendMoneyCompare original research",
            description: `${STUDIES.length} datasets on international money transfer cost, provider selection and timing, computed from ${nf(weekend.observations)} recorded provider quotes.`,
            url: "https://sendmoneycompare.com/research",
            license: "https://creativecommons.org/licenses/by/4.0/",
            mainEntity: {
              "@type": "ItemList",
              itemListElement: STUDIES.map((s, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: `https://sendmoneycompare.com${s.href}`,
                name: s.title,
              })),
            },
          }),
        }}
      />
    </>
  );
}
