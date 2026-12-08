import type { Metadata } from "next";
import Link from "@/components/EligibleLink";
import { setRequestLocale } from "next-intl/server";
import GuideResearchLayout from "@/components/GuideResearchLayout";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { seoDescription } from "@/lib/seo-title";
import { robotsFor } from "@/lib/seo-indexing";
import { compareHashHref, setLinkSource } from "@/lib/link-eligibility";
import { getAuthor } from "@/data/authors";
import { longDay, pageUpdated } from "@/lib/content-dates";
import {
  offerStudy as d,
  fullMonths,
  offerProviders,
  noOfferProviders,
  exampleBreakdown,
  longDate,
  monthLabel,
  routeLabel,
  money,
  pct,
  sharePct,
  dollarsOn,
  ordinal,
} from "@/lib/first-transfer-offers";

const SITE_URL = "https://sendmoneycompare.com";
const SLUG = "are-money-transfer-promotions-worth-it";
const PATH = `guides/${SLUG}`;
const URL = `${SITE_URL}/${PATH}`;
const PUBLISHED = "2026-12-07";
// The page's content date (rule 16): when what it says changed, not the
// study's data date, which is printed beside it as the data window.
const CONTENT_DATE = pageUpdated("/guides/are-money-transfer-promotions-worth-it");

const author = getAuthor("ahsan-mukhtar");

// Every figure below is read from first-transfer-offers.json (scripts/build-
// first-transfer-offers.ts), never typed into the copy.
const nf = (n: number) => n.toLocaleString("en-US");
const S = d.headline.small;
const L = d.headline.large;
const quotes = nf(d.totals.quotes);
const fromLong = longDate(d.window.from);
const toLong = longDate(d.window.to);
const offerShareAll = ((S.offers + L.offers) / (S.quotes + L.quotes)) * 100;
const inTen = Math.round(offerShareAll / 10);
const aboveMidLow = Math.min(S.offersAboveMidPct, L.offersAboveMidPct);
const aboveMidHigh = Math.max(S.offersAboveMidPct, L.offersAboveMidPct);
const year = d.rules.yearOfTransfers;
const offerRows = offerProviders();
const noOfferRows = noOfferProviders();
const topOffer = offerRows[0];
const ex = exampleBreakdown();
const exMoney = (n: number) => money(n, ex.to);
const months = fullMonths();
const firstMonth = months[0];
const lastMonth = months[months.length - 1];
const trendUp = (lastMonth.large.medianOfferPct ?? 0) - (firstMonth.large.medianOfferPct ?? 0) >= 0.1;
const routesLarge = d.routes.large.slice(0, 10);
const routeLow = d.routes.large[d.routes.large.length - 1];
const ria = d.firstPartyCheck.ria;
// Suspended providers stay in the history tables, not in advice on whom to use.
const SUSPENDED = new Set(["instarem"]);
const maxOfferStandard = Math.max(...offerRows.map((p) => p.large.bestStandardPct));
const outLeaders = noOfferRows.filter((p) => p.bestStandardPct > maxOfferStandard);
const xoom = d.firstPartyCheck.xoom;
// Providers whose own calculator showed a first-transfer rate Monito never did.
const missedByMonito = new Set(Object.entries(d.firstPartyCheck).filter(([, c]) => c.days > 0 && c.monitoShowedOffer === 0).map(([slug]) => slug));
const missedNames = noOfferRows.filter((p) => missedByMonito.has(p.slug)).map((p) => p.name);
const quarantinedShare = (d.totals.excluded.quarantined / (d.totals.quotes + d.totals.excluded.quarantined)) * 100;
/** "A, B and C" */
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const TITLE = `Are Money Transfer Promotions Worth It? ${quotes} Quotes Measured`;
const DESCRIPTION = `Welcome offers paid a median ${pct(L.medianOfferPct)} extra on a $1,000 first transfer. In ${sharePct(L.differentProviderPct)} of comparisons the top offer came from a provider that paid less from transfer two.`;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: { absolute: TITLE },
    description: seoDescription(DESCRIPTION),
    alternates: getAlternates(PATH, locale),
    // robotsFor() is undefined once Google may index the page: omit the key then,
    // so the layout's index/snippet directives apply (as /news/[slug] does). An
    // explicit `robots: undefined` printed no robots meta at all.
    ...(locale !== "en" && { robots: { index: false, follow: true } }),
    ...(locale === "en" && robotsFor(`/${PATH}`) && { robots: robotsFor(`/${PATH}`) }),
    openGraph: {
      title: TITLE,
      description: seoDescription(DESCRIPTION),
      url: URL,
      type: "article",
      publishedTime: PUBLISHED,
      modifiedTime: CONTENT_DATE,
      authors: ["Ahsan Mukhtar"],
      images: DEFAULT_OG_IMAGES,
    },
    twitter: { card: "summary_large_image", title: TITLE, description: seoDescription(DESCRIPTION) },
  };
}

const FAQ: { q: string; a: string }[] = [
  {
    q: "Are money transfer first-transfer offers worth it?",
    a: `For the first transfer, usually yes. Across ${quotes} quotes collected from ${fromLong} to ${toLong}, an offer added a median ${pct(S.medianOfferPct)} of the amount sent at about $100 and ${pct(L.medianOfferPct)} at about $1,000. The catch is what comes after: in ${sharePct(L.differentProviderPct)} of comparisons at about $1,000, the highest first-transfer payout came from a provider that was not paying the most at regular prices. Take the offer, then compare again before your second transfer.`,
  },
  {
    q: "Which money transfer providers offer a better rate on your first transfer?",
    a: `In our data, ${list(offerRows.filter((p) => p.large.offerSharePct >= 80 && !SUSPENDED.has(p.large.slug)).map((p) => p.large.name))} showed a new-customer offer on at least 80% of their quotes. ${list(noOfferRows.filter((p) => !missedByMonito.has(p.slug)).map((p) => p.name))} showed none on the comparison pages we archived, though promo codes and referral credits are not shown there. Offers come and go by route, so check the comparison on the day you send.`,
  },
  {
    q: "How can a promotional rate be better than the mid-market rate?",
    a: `The provider pays for it. Between ${sharePct(aboveMidLow)} and ${sharePct(aboveMidHigh)} of the offers we measured (excluding currencies with a parallel market) delivered more than the amount sent converted at the mid-market rate, after fees. No provider can do that on every transfer: it is a cost of winning a new customer, recovered on the transfers that follow.`,
  },
  {
    q: "Should I stay with the provider that gave me a first-transfer offer?",
    a: `Only if it also pays well at regular prices. Where the highest offer and the highest regular payout came from different providers, a sender who stayed with the offer provider was still ahead after ${year} transfers in only ${sharePct(L.whenDifferent.aheadAfterYearPct)} of comparisons at about $1,000 and ${sharePct(S.whenDifferent.aheadAfterYearPct)} at about $100. The head start was used up after a median ${L.whenDifferent.medianPaybackTransfers} more transfers at about $1,000.`,
  },
  {
    q: "Can I use more than one first-transfer offer?",
    a: `Each offer is for a provider's new customers, so you can use one per provider. A median of ${S.offersPerComparison} providers showed an offer on each comparison we archived, out of a median ${L.providersPerComparison} quoting at about $1,000. Read each offer's conditions: most apply to the first transfer only, some to a first run of transfers, and the extra may be capped at an amount.`,
  },
];

const articleSchema = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: TITLE,
  description: DESCRIPTION,
  datePublished: PUBLISHED,
  dateModified: CONTENT_DATE,
  author: { "@type": "Person", name: "Ahsan Mukhtar", url: `${SITE_URL}/about/ahsan-mukhtar` },
  publisher: { "@id": `${SITE_URL}/#organization` },
  mainEntityOfPage: URL,
};

const datasetSchema = {
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Money transfer first-transfer offers: value and payback",
  description: `New-customer offers and standard prices from ${d.totals.providers} money transfer providers and banks on ${d.totals.routes} routes, as Monito's comparison pages displayed them, archived daily from ${d.window.from} to ${d.window.to}: ${quotes} quotes in ${nf(d.totals.comparisons)} same-day comparisons.`,
  url: URL,
  temporalCoverage: `${d.window.from}/${d.window.to}`,
  dateModified: CONTENT_DATE,
  creator: { "@id": `${SITE_URL}/#organization` },
  license: "https://creativecommons.org/licenses/by/4.0/",
  measurementTechnique:
    "Each provider's first-transfer payout (its new-customer offer where one pays more) compared with its standard payout and with the mid-market rate on the same comparison page; offer value expressed as a percentage of the amount sent.",
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
};

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-[var(--color-outline)] bg-[var(--color-surface-container)] p-4">
      <div className="text-2xl font-normal text-[var(--color-on-surface)] tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-[var(--color-on-surface-variant)] leading-snug">{label}</div>
    </div>
  );
}

const th = "pb-2 px-3 font-medium text-right";
const td = "py-2.5 px-3 text-right tabular-nums text-[var(--color-on-surface-variant)]";
const tdName = "py-2.5 pr-3 text-[var(--color-on-surface)]";
const link = "text-[var(--color-primary)] hover:underline";

export default async function PromotionsWorthItPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  setLinkSource(`/${PATH}`); // Bing-only pages may link each other (link-eligibility.ts)

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetSchema) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <GuideResearchLayout slug={SLUG}>
        <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-on-surface-variant)]">
          <Link href="/guides" className="hover:underline">Guides</Link>
          <span className="mx-1.5">/</span>
          <span>First-transfer offers</span>
        </nav>

        <h1 className="mt-3 text-3xl sm:text-4xl font-normal text-[var(--color-on-surface)] leading-tight">
          Are first-transfer offers worth it? We tracked new-customer deals for {d.window.days} days.
        </h1>

        <p className="mt-3 text-sm text-[var(--color-on-surface-variant)]">
          By{" "}
          <Link href="/about/ahsan-mukhtar" className={link}>{author?.name ?? "Ahsan Mukhtar"}</Link>
          {" "}· Data {fromLong} – {toLong} · Updated {longDay(CONTENT_DATE)}
        </p>

        <div className="mt-6 rounded-2xl border border-[var(--color-outline)] bg-[var(--color-primary-surface)] p-5">
          <p className="text-[var(--color-on-surface)] leading-relaxed">
            <strong>Short answer: take the offer, then compare again.</strong> About {inTen} in 10 of the{" "}
            {quotes} quotes we archived came with a new-customer offer. At about $1,000 it added a median{" "}
            <strong>{pct(L.medianOfferPct)}</strong> of the amount sent (around {dollarsOn(L.medianOfferPct, 1000)});
            at about $100, <strong>{pct(S.medianOfferPct)}</strong> (around {dollarsOn(S.medianOfferPct, 100)}).
          </p>
          <p className="mt-3 text-[var(--color-on-surface)] leading-relaxed">
            The catch: in <strong>{sharePct(L.differentProviderPct)}</strong> of comparisons at about $1,000,
            the highest first-transfer payout came from a different provider than the highest regular payout.
            The head start was gone after a median {L.whenDifferent.medianPaybackTransfers} more transfers,
            and a sender who stayed for {year} transfers ended up behind in{" "}
            {sharePct(100 - L.whenDifferent.aheadAfterYearPct)} of those cases.
          </p>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat value={quotes} label={`quotes over ${d.window.days} days, ${d.totals.routes} routes`} />
          <Stat value={sharePct(offerShareAll)} label="of quotes carried a new-customer offer" />
          <Stat value={sharePct(L.offersAboveMidPct)} label="of offers at ~$1,000 paid above the mid-market rate" />
          <Stat value={sharePct(L.differentProviderPct)} label="of comparisons: top offer ≠ top regular payout" />
        </div>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">What a first-transfer offer is worth</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          A first-transfer offer is a better exchange rate, a waived fee or both, for a provider’s new
          customers. We measured each one as the extra it pays the recipient over the same provider’s
          standard price, as a share of the amount sent.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Amount sent</th>
                <th className={th}>Quotes with an offer</th>
                <th className={th}>Median offer</th>
                <th className={th}>Middle half of offers</th>
                <th className={th}>Paid above mid-market</th>
              </tr>
            </thead>
            <tbody>
              {([["About $100", S], ["About $1,000", L]] as const).map(([label, h]) => (
                <tr key={label} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{label}</td>
                  <td className={td}>{sharePct(h.offerSharePct)}</td>
                  <td className={td}>{pct(h.medianOfferPct)}</td>
                  <td className={td}>{pct(h.p25OfferPct)} – {pct(h.p75OfferPct)}</td>
                  <td className={td}>{sharePct(h.offersAboveMidPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[var(--color-on-surface-variant)] leading-relaxed">
          The offers shrink as a share of the amount as the amount grows: many of them waive a flat fee,
          which is a bigger part of a small transfer. On the quotes that carried one (currencies with a parallel market left
          out), the offer took the median all-in cost from {pct(L.medianStandardCostPct)} of the amount to{" "}
          {pct(L.medianFirstCostPct)} at about $1,000, and from {pct(S.medianStandardCostPct)} to{" "}
          {pct(S.medianFirstCostPct)} at about $100.
        </p>
        <p className="mt-3 text-[var(--color-on-surface-variant)] leading-relaxed">
          Between {sharePct(aboveMidLow)} and {sharePct(aboveMidHigh)} of offers delivered more than the
          amount sent converted at the mid-market rate, after fees. A provider paying above that rate is
          spending its own money to win you; it is not a price it can hold on every transfer.
        </p>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">Which providers make new-customer offers</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          {offerRows.length} of the {d.totals.providers} providers carried an offer on at least 10% of
          their quotes. The table shows how often each one carried an offer,
          what it was worth, and how often that provider paid the most on a comparison, first with its
          offer and then at its regular price. {topOffer.large.name} made the highest first-transfer payout on{" "}
          {sharePct(topOffer.large.bestFirstPct)} of the comparisons it appeared in at about $1,000, and the
          highest regular payout on {sharePct(topOffer.large.bestStandardPct)}.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Provider</th>
                <th className={th}>Quotes with an offer</th>
                <th className={th}>Median offer, ~$100</th>
                <th className={th}>Median offer, ~$1,000</th>
                <th className={th}>Offers above mid-market</th>
                <th className={th}>Top first-transfer payout</th>
                <th className={th}>Top regular payout</th>
              </tr>
            </thead>
            <tbody>
              {offerRows.map(({ large, small }) => (
                <tr key={large.slug} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{large.name}</td>
                  <td className={td}>{sharePct(large.offerSharePct)}</td>
                  <td className={td}>{pct(small?.medianOfferPct)}</td>
                  <td className={td}>{pct(large.medianOfferPct)}</td>
                  <td className={td}>{sharePct(large.offersAboveMidPct)}</td>
                  <td className={td}>{sharePct(large.bestFirstPct)}</td>
                  <td className={td}>{sharePct(large.bestStandardPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--color-on-surface-variant)] leading-relaxed">
          At about $1,000 unless marked. “Top” shares are of the comparisons each provider appeared in.
          Instarem’s quotes run to its suspension on December 3, 2026 (
          <Link href="/news/instarem-suspended-taptap-send-outage-2026" className={link}>what happened</Link>).
        </p>
        <p className="mt-4 text-[var(--color-on-surface-variant)] leading-relaxed">
          Others never showed an offer on the comparisons we archived.
          {outLeaders.length > 0 &&
            ` ${list(outLeaders.map((p) => p.name))} paid the most at regular prices more often than any provider with an offer.`}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Provider, no offer shown</th>
                <th className={th}>Top regular payout, ~$1,000</th>
                <th className={th}>Top regular payout, ~$100</th>
              </tr>
            </thead>
            <tbody>
              {noOfferRows.map((p) => (
                <tr key={p.slug} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{p.name}</td>
                  <td className={td}>{sharePct(p.bestStandardPct)}</td>
                  <td className={td}>{sharePct(d.providers.small.find((s) => s.slug === p.slug)?.bestStandardPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--color-on-surface-variant)] leading-relaxed">
          Promo codes and referral credits are not shown on these comparison pages.
          {missedNames.length > 0 &&
            ` ${list(missedNames)}’s own calculator showed a first-transfer rate on some routes where Monito’s page did not.`}
        </p>
        <p className="mt-4 text-[var(--color-on-surface-variant)] leading-relaxed">
          The provider paying the most at regular prices had no new-customer offer at all in{" "}
          {sharePct(L.bestStandardHasNoOfferPct)} of comparisons at about $1,000. Who leads at regular
          prices changes by route and by day; our{" "}
          <Link href="/provider-consistency" className={link}>provider consistency index</Link> tracks it.
        </p>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">Why the top welcome offer seldom pays the most later</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          In {sharePct(L.differentProviderPct)} of comparisons at about $1,000 and{" "}
          {sharePct(S.differentProviderPct)} at about $100, the provider with the highest first-transfer
          payout was not the one with the highest regular payout. At regular prices it ranked a median{" "}
          {ordinal(L.whenDifferent.medianStandardRank)} of {L.providersPerComparison} at about $1,000. On
          its first transfer, the top offer beat the top regular price by a median{" "}
          {pct(L.medianExtraOnFirstPct)} of the amount sent.
        </p>
        <h3 className="mt-6 text-lg font-normal text-[var(--color-on-surface)]">
          One comparison: {routeLabel(ex.route)}, {nf(ex.amount)} {ex.from} on {longDate(ex.day)}
        </h3>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          At the mid-market rate, {nf(ex.amount)} {ex.from} was {exMoney(ex.atMid)}. {ex.offerCount} of the{" "}
          {ex.rows.length} providers on the page had a new-customer offer.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Provider</th>
                <th className={th}>Regular payout</th>
                <th className={th}>First-transfer payout</th>
              </tr>
            </thead>
            <tbody>
              {ex.rows.map((r) => (
                <tr key={`${r.slug}-${r.name}`} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{r.name}</td>
                  <td className={td}>{exMoney(r.standard)}</td>
                  <td className={td}>{r.first != null ? exMoney(r.first) : "No offer"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[var(--color-on-surface-variant)] leading-relaxed">
          {ex.bestFirst.name}’s offer paid {exMoney(ex.firstOf(ex.bestFirst))}, {exMoney(ex.headStart)} more
          than a first transfer with {ex.bestStandard.name}, which paid the most at regular prices. From
          the second transfer, {ex.bestFirst.name} ({ordinal(ex.bestFirstRank)} on regular prices) paid{" "}
          {exMoney(ex.shortfall)} less each time
          {ex.payback != null ? `, so the head start was gone after about ${Math.ceil(ex.payback)} more transfers.` : "."}{" "}
          <Link href={compareHashHref(ex.from, ex.to, ex.amount)} className={link}>
            Compare {routeLabel(ex.route)} today
          </Link>
          .
        </p>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">How many transfers until a welcome offer is used up</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          Where the top offer and the top regular payout came from different providers, we counted the
          later transfers it takes for the offer’s head start to be given back at the offer provider’s
          regular price.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Amount sent</th>
                <th className={th}>Head start on transfer 1</th>
                <th className={th}>Given back per later transfer</th>
                <th className={th}>Used up within 3 transfers</th>
                <th className={th}>Still ahead after {year}</th>
              </tr>
            </thead>
            <tbody>
              {([["About $100", S], ["About $1,000", L]] as const).map(([label, h]) => (
                <tr key={label} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{label}</td>
                  <td className={td}>{pct(h.whenDifferent.medianHeadStartPct)}</td>
                  <td className={td}>{pct(h.whenDifferent.medianShortfallPerTransferPct)}</td>
                  <td className={td}>{sharePct(h.whenDifferent.paybackWithin3Pct)}</td>
                  <td className={td}>{sharePct(h.whenDifferent.aheadAfterYearPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--color-on-surface-variant)] leading-relaxed">
          Medians, as a share of the amount sent. “Head start” counts the regular-price leader’s own offer
          when it had one, since a new customer gets that too.
        </p>
        <p className="mt-4 text-[var(--color-on-surface-variant)] leading-relaxed">
          For someone sending money home every month, {year} transfers is a year. Staying with the provider
          that won you with an offer left you behind the regular-price leader in{" "}
          {sharePct(100 - L.whenDifferent.aheadAfterYearPct)} of those comparisons at about $1,000. Taking
          the offer and then moving to the regular-price leader kept the whole head start.
        </p>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">Are first-transfer offers getting bigger?</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          {trendUp
            ? `The share of quotes with an offer held steady, but the offers grew: the median at about $1,000 rose from ${pct(firstMonth.large.medianOfferPct)} in ${monthLabel(firstMonth.month)} to ${pct(lastMonth.large.medianOfferPct)} in ${monthLabel(lastMonth.month)}.`
            : `Neither the share of quotes with an offer nor its size moved much: the median at about $1,000 was ${pct(firstMonth.large.medianOfferPct)} in ${monthLabel(firstMonth.month)} and ${pct(lastMonth.large.medianOfferPct)} in ${monthLabel(lastMonth.month)}.`}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Month</th>
                <th className={th}>Quotes with an offer</th>
                <th className={th}>Median offer, ~$100</th>
                <th className={th}>Median offer, ~$1,000</th>
                <th className={th}>Top offer ≠ top regular, ~$1,000</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.month} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>{monthLabel(m.month)}</td>
                  <td className={td}>{sharePct(m.offerSharePct)}</td>
                  <td className={td}>{pct(m.small.medianOfferPct)}</td>
                  <td className={td}>{pct(m.large.medianOfferPct)}</td>
                  <td className={td}>{sharePct(m.large.differentProviderPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-[var(--color-on-surface-variant)] leading-relaxed">
          Complete months only; the first and last months of the window are partial.
        </p>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">Routes with the largest first-transfer offers</h2>
        <p className="mt-2 text-[var(--color-on-surface-variant)] leading-relaxed">
          Median offer on a 1,000-unit transfer in the sending currency, on routes with at least{" "}
          {d.rules.minRouteOffers} offers in the window. The smallest was {routeLabel(routeLow.route)} at{" "}
          {pct(routeLow.medianOfferPct)}.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[var(--color-on-surface-variant)]">
                <th className="pb-2 pr-3 font-medium">Route</th>
                <th className={th}>Median offer</th>
                <th className={th}>Quotes with an offer</th>
                <th className={th}>Top offer ≠ top regular</th>
              </tr>
            </thead>
            <tbody>
              {routesLarge.map((r) => (
                <tr key={r.route} className="border-t border-[var(--color-outline)]">
                  <td className={tdName}>
                    <Link href={compareHashHref(r.from, r.to, r.amount)} className={link}>{routeLabel(r.route)}</Link>
                  </td>
                  <td className={td}>{pct(r.medianOfferPct)}</td>
                  <td className={td}>{sharePct(r.offerSharePct)}</td>
                  <td className={td}>{sharePct(r.differentProviderPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">How to use a first-transfer offer without overpaying later</h2>
        <ol className="mt-3 space-y-3 text-[var(--color-on-surface-variant)] leading-relaxed list-decimal pl-5">
          <li>
            <strong>Take the offer for the first transfer.</strong> It is real money: the top offer beat the
            top regular price by a median {pct(L.medianExtraOnFirstPct)} at about $1,000 and{" "}
            {pct(S.medianExtraOnFirstPct)} at about $100.
          </li>
          <li>
            <strong>Compare again before the second transfer.</strong> The offer is spent; what matters now
            is the regular payout, and the provider that won you is usually mid-table on it.{" "}
            <Link href="/send-money" className={link}>Compare your route</Link>.
          </li>
          <li>
            <strong>One offer per provider.</strong> Offers are for each provider’s new customers, and a
            median of {S.offersPerComparison} providers showed one on each comparison.
          </li>
          <li>
            <strong>Read the conditions.</strong> Monito labels these offers for new customers only. Most
            cover the first transfer, some a first run of transfers, and the better rate may stop at an
            amount.
          </li>
          <li>
            <strong>Price the recipient amount, not the badge.</strong> A waived fee and a better rate are
            both in the payout. Our{" "}
            <Link href="/guides/money-transfer-promo-codes-referral-programs" className={link}>promo codes and referral guide</Link>{" "}
            lists the codes; the payout tells you what they are worth.
          </li>
        </ol>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">How we measured first-transfer offers</h2>
        <div className="mt-2 space-y-3 text-[var(--color-on-surface-variant)] leading-relaxed">
          <p>
            Monito’s comparison pages show each provider’s new-customer offer next to its standard price,
            from the same quote at the same moment. Our collector reads them once a day at two amounts per
            route and keeps every copy. This study uses {quotes} of those quotes, from{" "}
            {d.totals.providers} providers and banks on {d.totals.routes} routes, collected from {fromLong}{" "}
            to {toLong}: the last quote of each provider, route, amount and day.
          </p>
          <p>
            Monito prices 100 and 1,000 units of the sending currency, so we placed each quote by its
            value in US dollars on its day: $50 to $200 is “about $100”, $500 to $1,500 is “about $1,000”.
            Quotes outside both ranges (100 Omani rials, 1,000 yen) are left out. A comparison is one route,
            amount and day with at least {d.rules.minProviders} providers quoting; there were{" "}
            {nf(d.totals.comparisons)}.
          </p>
          <p>
            An offer counts when it pays more than the provider’s standard payout. Some listed offers pay
            the same as the standard price at a given amount, and we count those as no offer. None paid
            less. The mid-market rate is the one Monito shows on the same page.
          </p>
          <p>
            <strong>A check against the providers’ own data.</strong> Ria’s own price feed, which we also
            collect, returns its first-transfer rate. On the {nf(ria.days)} route-days both sources quoted
            the same Ria route and amount, the median difference between Monito’s offer and Ria’s own rate
            was {pct(ria.medianDifferencePct, 2)}, and{" "}
            {ria.within1PctShare === 100 ? "none differed by more than 1%." : `${sharePct(ria.within1PctShare)} were within 1%.`}
          </p>
        </div>
        <h3 className="mt-6 text-lg font-normal text-[var(--color-on-surface)]">What this study cannot see</h3>
        <ul className="mt-2 space-y-2 text-[var(--color-on-surface-variant)] leading-relaxed list-disc pl-5">
          <li>
            <strong>Offers Monito does not show.</strong> Xoom’s own calculator returned a first-transfer rate
            on {nf(xoom.days)} route-days where Monito showed{" "}
            {xoom.monitoShowedOffer === 0 ? "no Xoom offer at all" : `a Xoom offer on ${nf(xoom.monitoShowedOffer)}`}.
            Promo codes and referral credits are not in the data either. The share of quotes with an offer
            is a floor.
          </li>
          <li>
            <strong>Conditions.</strong> We see the payout, not the fine print: minimum amounts, caps, card
            payment fees or whether you qualify.
          </li>
          <li>
            <strong>Bank-to-bank only.</strong> We keep each provider’s bank-account-to-bank-account quote
            where it has one. Cash pickup and card payment are priced differently.
          </li>
          <li>
            <strong>Parallel-market currencies</strong> (such as the naira, cedi and Egyptian pound) are
            left out of the comparisons with the mid-market rate, where providers can legitimately pay above
            the official rate. They stay in the provider-to-provider comparisons.
          </li>
          <li>
            <strong>Excluded rows.</strong> Quotes with an implausible cost or offer (
            {pct(quarantinedShare, 1)} of them) were held back as bad upstream data, and providers hidden from
            our comparison were left out. Related reading: how{" "}
            <Link href="/transfer-cost-by-amount" className={link}>transfer cost changes with the amount</Link>{" "}
            and{" "}
            <Link href="/guides/remittance-cost-transparency-study" className={link}>how much of a transfer’s cost you can see</Link>.
          </li>
        </ul>

        <h2 className="mt-10 text-2xl font-normal text-[var(--color-on-surface)]">First-transfer offers: your questions</h2>
        <div className="mt-2 space-y-5">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="text-lg font-normal text-[var(--color-on-surface)]">{f.q}</h3>
              <p className="mt-1 text-[var(--color-on-surface-variant)] leading-relaxed">{f.a}</p>
            </div>
          ))}
        </div>

        <p className="mt-8 text-sm text-[var(--color-on-surface-variant)]">
          Data licensed CC BY 4.0. If you cite this analysis, please link back to this page.
        </p>
      </GuideResearchLayout>
    </>
  );
}
