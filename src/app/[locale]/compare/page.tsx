import { seoDescription } from "@/lib/seo-title";
import PolicyLinks from "@/components/PolicyLinks";
import Link from "@/components/EligibleLink";
import { quoteDataDate } from "@/lib/unified-quotes";
import Image from "next/image";
import { providers } from "@/data/providers";
import Container from "@/components/Container";
import CompareShowdown from "@/components/CompareShowdown";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { getCompareCanonicalSlug } from "@/lib/compare-canonical";
import { SITEMAP_COMPARISON_SLUGS } from "@/lib/sitemap-allowlists";
import type { Metadata } from "next";
import PartnerFeatureBlock from "@/components/PartnerFeatureBlock";
import SponsorGeoSwap from "@/components/SponsorGeoSwap";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { generateQuotes } from "@/lib/quotes-engine";
import { MATERIALITY_BAND_PCT } from "@/lib/rank-quotes";
import { SITE_STATS, atLeast } from "@/lib/site-stats";
import { PageByline } from "@/components/PageByline";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { getAuthor } from "@/data/authors";
import { COMPARISON_CORRIDORS, generateComparisonContent, measurePair } from "@/lib/comparison-content";
import { HUB_CHILD_LINKS } from "@/lib/link-eligibility";
import { CONSISTENCY_INDEX, TOP_LEADER, TOP_LEADER_SHARE } from "@/lib/consistency-index";
import { REMITTANCE_INDEX } from "@/lib/remittance-cost-index";
import { weekendMarkup } from "@/lib/weekend-markup";
import { DELIVERY_SPEED, DELIVERY_TESTS, fmtMinutes } from "@/lib/delivery-speed";

// Revalidate every 6 hours — matches scraper cadence (parity with /compare/[slug]).
export const revalidate = 21600;

/**
 * The date our quote data was actually collected — an E-E-A-T freshness signal.
 *
 * Derived from the quotes themselves. This used to stat() three filenames, one of
 * which does not exist and two of which were last written in March, so the page
 * told readers the data was five months stale while the quotes were same-day.
 */
function getDataFreshnessDate(): string {
  return quoteDataDate ?? new Date().toISOString().split("T")[0];
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "compare" });
  return {
    title: t("metaTitle"),
    description: seoDescription(t("metaDescription")),
    alternates: getAlternates("compare", locale),
    openGraph: {
      title: t("metaTitle"),
      description: t("metaDescription"),
      url: "https://sendmoneycompare.com/compare",
      images: DEFAULT_OG_IMAGES,
    },
    keywords: t("metaKeywords"),
  };
}

interface Matchup {
  slug: string;
  nameA: string;
  nameB: string;
  logoA: string;
  logoB: string;
}

/**
 * Matchups are drawn ONLY from SITEMAP_COMPARISON_SLUGS — the Bing/GSC-validated,
 * indexed comparison pages. The old top-8-alphabetical loop generated 28 pairs,
 * most of them noindexed thin auto-pages (see project_thin_compare_noindex_may22),
 * so chips pointed at pages Google was told to drop. Linking only to allowlisted
 * pairs concentrates internal-link equity on URLs that actually rank.
 * Bing-winning pairs (moneygram-vs-western-union 68i, remitly-vs-western-union 10i,
 * paypal-vs-revolut 11i) surface first; Remitly is the #1 Bing brand (6,101i).
 */
const BING_PRIORITY_PAIRS = [
  "wise-vs-remitly",
  "western-union-vs-moneygram",
  "remitly-vs-western-union",
  "wise-vs-revolut",
  "paypal-vs-revolut",
  "wise-vs-paypal",
  "remitly-vs-moneygram",
  "paypal-vs-xoom",
];

function buildMatchups(): Matchup[] {
  const ordered = [
    ...BING_PRIORITY_PAIRS.filter((s) => SITEMAP_COMPARISON_SLUGS.has(s)),
    ...[...SITEMAP_COMPARISON_SLUGS].filter((s) => !BING_PRIORITY_PAIRS.includes(s)),
  ];
  const matchups: Matchup[] = [];
  const seen = new Set<string>();
  for (const raw of ordered) {
    const canonical = getCompareCanonicalSlug(raw);
    if (seen.has(canonical)) continue;
    const [slugA, slugB] = raw.split("-vs-");
    const a = providers.find((p) => p.slug === slugA);
    const b = providers.find((p) => p.slug === slugB);
    if (!a || !b) continue; // bank-vs-bank pairs (lloyds-vs-nationwide) aren't in providers[]
    seen.add(canonical);
    matchups.push({ slug: canonical, nameA: a.name, nameB: b.name, logoA: a.logo, logoB: b.logo });
  }
  return matchups;
}

// Figures for the FAQ answers below, all read from datasets (rule 7).
const usd = (n: number, digits = 0) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const monthYear = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const WEEKEND_WIDER_PCT = weekendMarkup.providers.length
  ? Math.round((100 * weekendMarkup.providers.filter((p) => p.premiumPp > 0).length) / weekendMarkup.providers.length)
  : 0;
const TIMED_FAST_PCT = DELIVERY_TESTS.length
  ? Math.round((100 * DELIVERY_TESTS.filter((t) => t.outcome === "delivered" && t.durationMinutes <= 2).length) / DELIVERY_TESTS.length)
  : 0;
const TIMED_RETURNED = (() => {
  const r = DELIVERY_TESTS.find((t) => t.outcome === "returned" && typeof t.durationMinutes === "number");
  return r ? fmtMinutes(r.durationMinutes) : "";
})();

/** Compare-tool FAQ — question-format phrasing that wins on Bing (e.g. "exchange
 *  rate mark up" 66.7% CTR, "does revolut charge fees abroad" 75% CTR). Kept generic
 *  to the comparison TOOL so it does not cannibalise the pair-specific FAQs on the
 *  /compare/[slug] articles (anti-cannibalisation rule, feedback_corridor_depth_template). */
const COMPARE_FAQS: { q: string; a: string }[] = [
  {
    q: "How do you decide which provider is cheaper?",
    a: "By the amount the recipient actually receives — never the advertised fee. The true cost of a transfer is the stated fee plus the exchange-rate markup (markup % × amount sent), and the markup scales with transfer size while a flat fee does not. Our tool takes each provider's live rate (collected every 6 hours from provider APIs and calculators), nets out both the fee and the markup, and shows you the single number that matters: what lands in the recipient's account. This is the same all-in logic the World Bank uses in its Remittance Prices Worldwide survey.",
  },
  {
    q: "What is an exchange rate markup?",
    a: "It's the gap between the mid-market rate (the real interbank midpoint you can check on Google, the midpoint of the buy and sell prices) and the weaker rate a provider gives you. You calculate it as ((mid-market rate − your quoted rate) ÷ mid-market rate) × 100. If the mid-market is 1.30 and you're quoted 1.26, that's a 3.08% markup. It's the provider's margin on the conversion and it's almost never shown as a line item — it's baked into the rate itself, which is exactly why it's easy to miss.",
  },
  {
    q: "Why do 'zero fee' transfers sometimes cost more?",
    a: "Because the cost moves from a visible fee into the hidden exchange-rate markup. On a $1,000 transfer, a provider charging a $0 fee with a 3% markup costs you $30 — worse than a rival charging a visible $10 fee on a near-mid-market rate ($15 total). The markup also scales: 3% on a $10,000 transfer is $300. That's why we rank on the receive amount, which already nets out both.",
  },
  {
    q: "How do markups compare across provider types?",
    a: "They vary widely. Wise advertises the mid-market rate with no markup, charging an explicit upfront fee instead (often from roughly 0.4–0.6% of the amount). Remittance apps like Remitly typically apply around 1–3% above mid-market. High-street banks run roughly 2–4.5%. Cash-pickup networks like Western Union are commonly 2–4%, and PayPal/Xoom sit at the higher end (PayPal publishes a 3.5–4% conversion fee). The World Bank's global average all-in cost is about 6.4% of the amount sent — so the spread between cheapest and most expensive is large.",
  },
  {
    q: "Is the comparison data live?",
    a: "Yes. Rates and fees are scraped from provider APIs and calculators every 6 hours and merged by source priority (direct API first, then aggregators, then fallback). The receive-amount figures update with each refresh, so the verdict reflects current pricing rather than a static table. We also flag any provider where we don't have fresh data for your chosen currency pair.",
  },
  {
    q: "Are these affiliate links?",
    a: "Some are. When you click \u201cSend with\u201d we may earn a commission at no cost to you. It never changes which provider the tool shows as cheaper — the winner is decided purely by the live receive amount. See our methodology for exactly how we rank.",
  },
  // 2026-11-11: the four questions /compare-money-transfer answered before it
  // 301'd here on 2026-10-28. Bing's AI Performance export credited that URL
  // with 11,738 Copilot citations, the most of any URL we no longer serve, and
  // this hub answered none of the four. Every figure is read from a dataset.
  {
    q: "Which money transfer service has the best exchange rate?",
    a: `None wins everywhere, so the answer depends on your route and amount. ${TOP_LEADER.providerName} delivered the most on ${TOP_LEADER.corridorsLed} of the ${CONSISTENCY_INDEX.comparableCorridors} corridors we can compare (${TOP_LEADER_SHARE}%), more than any other provider, which still leaves most routes to someone else. Banks are rarely the answer: in our remittance cost index, sending ${usd(REMITTANCE_INDEX.amount)} cost ${usd(REMITTANCE_INDEX.avgBankCost, 2)} on average through a bank and ${usd(REMITTANCE_INDEX.avgSpecialistCost, 2)} through a specialist transfer service, fee and exchange rate together. Price your own route in the tool above: the provider at the top is the one that delivers the most for that amount today.`,
  },
  {
    q: "Are there hidden fees in international money transfers?",
    a: `Yes, and the biggest one is not called a fee. Banks in our index charge smaller upfront fees than specialist services (${REMITTANCE_INDEX.avgBankFeePct}% of the amount against ${REMITTANCE_INDEX.avgSpecialistFeePct}%), yet cost more in total, because the rest of their price is in the exchange rate. Four other costs rarely appear on the quote. Your card issuer may treat a card-funded transfer as a cash advance, with its own fee and interest from day one. A SWIFT payment can pass through intermediary banks that deduct a charge on the way, and the recipient's bank may charge to receive it; whether those come out of the amount depends on the charge option (OUR, SHA or BEN) the sending bank uses. Cash pickup and instant delivery are often priced above a bank deposit on the same route. And a first-transfer promotional rate is not the rate you get next time. Weekend timing matters less than the provider: in our quote archive since ${monthYear(weekendMarkup.dataRange.from)}, ${WEEKEND_WIDER_PCT}% of providers priced their rate weaker at weekends and the rest the same or better.`,
  },
  {
    q: "Is it safe to send money with an online transfer service?",
    a: "It is when the service is regulated where you live, and you can check that yourself. In the US, a money transmitter must be licensed by the states it serves and registered with FinCEN as a money services business (FinCEN's MSB Registrant Search lists them). The CFPB's Remittance Transfer Rule then gives you a written disclosure of the exchange rate, fees and amount received before you pay, 30 minutes to cancel after paying (unless the money has already been picked up or deposited), and 180 days to report an error, which the provider must investigate. In the UK, look the firm up on the FCA Register: an authorised payment or e-money institution must safeguard your money separately from its own, but that money is not covered by the FSCS the way a bank deposit is. In the EU, providers are licensed as payment or e-money institutions by a national regulator under the same kind of safeguarding rules. The commonest loss is not a failed provider but a scam: never send money to someone you have not met in person, whatever the platform.",
  },
  {
    q: "How long does an international money transfer take?",
    a: `It depends on the route, the payout method and the provider, and the time on a quote is the provider's own promise. Mobile-wallet and instant bank payouts can arrive within minutes, while a SWIFT bank transfer can take days when it passes through intermediary banks. Promises disagree too: on ${DELIVERY_SPEED.disagreement.pct}% of the provider-and-route pairs that two comparison sources described in the same week, the delivery times they published were a day or more apart. In the US, the Remittance Transfer Rule requires the provider to state the date the money will be available before you pay. We also time transfers we send ourselves, from each provider's own status timeline: ${TIMED_FAST_PCT}% of ours were paid out within two minutes${TIMED_RETURNED ? `, and one came back to us after ${TIMED_RETURNED}` : ""}.`,
  },
];

/**
 * Round-4 brief §0.3 (worksheet 04): "table of popular pairs with measured
 * results". The same measurement each comparison page makes —
 * generateComparisonContent() over COMPARISON_CORRIDORS, summarised by
 * measurePair() — for the comparisons this hub links (HUB_CHILD_LINKS), so a
 * row here can never disagree with the page it links to.
 */
function measuredHeadToHeads() {
  return (HUB_CHILD_LINKS["/compare"] ?? []).flatMap((href) => {
    const [slugA, slugB] = href.replace("/compare/", "").split("-vs-");
    const a = providers.find((p) => p.slug === slugA);
    const b = providers.find((p) => p.slug === slugB);
    if (!a || !b) return [];
    const m = measurePair(generateComparisonContent(a, b).corridorData);
    return [{ href, a: a.name, b: b.name, priced: m.priced.length, winsA: m.winsA.length, winsB: m.winsB.length, medGap: m.medGap }];
  });
}

const routeLabel = (c: (typeof COMPARISON_CORRIDORS)[number]) => `${c.currencySymbol}${c.amount.toLocaleString("en-US")} ${c.from} to ${c.to}`;

export default async function ComparisonIndexPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "compare" });
  const matchups = buildMatchups();
  const dataUpdated = getDataFreshnessDate();
  const editor = getAuthor(EDITORIAL_AUTHOR_SLUG);

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Money Transfer Provider Comparisons",
    description: "Head-to-head comparisons of international money transfer providers. See fees, exchange rates, and features side by side.",
    numberOfItems: matchups.length,
    itemListElement: matchups.slice(0, 10).map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${c.nameA} vs ${c.nameB}`,
      url: `https://sendmoneycompare.com/compare/${c.slug}`,
    })),
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: COMPARE_FAQS.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  // Typed as WebPage, not WebApplication. Google's Software App rich result
  // requires an aggregateRating alongside name + offers, and we have no
  // genuine rating for our own tool — inventing one would be fabricated review
  // data. WebPage + isAccessibleForFree states the same facts (it's a free
  // interactive comparison) without claiming a rich-result type we can't meet.
  const appSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Money Transfer Provider Comparison Tool",
    description: "Pick any two money transfer providers and instantly see who delivers more — live exchange rates, fees, and a feature-by-feature comparison.",
    url: "https://sendmoneycompare.com/compare",
    isAccessibleForFree: true,
    isPartOf: { "@type": "WebSite", "@id": "https://sendmoneycompare.com/#website" },
    // The byline's author, by the @id /about/<slug> declares — not a typed copy.
    ...(editor && {
      author: {
        "@type": "Person",
        "@id": `https://sendmoneycompare.com/about/${editor.slug}#person`,
        name: editor.name,
        url: `https://sendmoneycompare.com/about/${editor.slug}`,
        jobTitle: editor.role,
        ...(editor.linkedin && { sameAs: [editor.linkedin] }),
      },
    }),
    dateModified: pageUpdated("/compare"),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      {/* ─── HERO + TOOL — the showdown is the product, kept above the fold ─── */}
      <section className="bg-[var(--color-surface)] pt-5 sm:pt-8 pb-10 sm:pb-14 border-b border-[var(--color-outline)]">
        <Container>
          <nav className="text-2sm text-[var(--color-on-surface-variant)] mb-3">
            <Link href="/" className="hover:text-[var(--color-on-surface)] transition-colors">Home</Link>
            {" / "}
            <span className="text-[var(--color-on-surface)]">Compare</span>
          </nav>
          <div className="mb-5 sm:mb-6">
            <h1 className="text-[28px] sm:text-4xl font-semibold text-[var(--color-on-surface)] leading-[1.08] tracking-[-0.03em]">
              {t("heading")}
            </h1>
            <p className="text-sm sm:text-base text-[var(--color-on-surface-variant)] mt-2 whitespace-normal sm:whitespace-nowrap">
              Pick any two providers. See who delivers more — live rates, fees and features, side by side.
            </p>
            {/* Round-3 QA item 7: a named editor and the hub's content date (its
                sitemap lastmod). The rates' own date is under the showdown. */}
            <div className="mt-3">
              <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated("/compare")} cadence={null} />
            </div>
          </div>
          <div>
            <CompareShowdown
              initialQuotes={generateQuotes(1000, "USD", "INR")}
              initialCorridor={{ amount: 1000, from: "USD", to: "INR" }}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-[var(--color-on-surface-variant)]">
            <span>
              Live rates collected{" "}
              <time dateTime={dataUpdated}>
                {new Date(dataUpdated + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              </time>
            </span>
            <span className="w-1 h-1 rounded-full bg-[var(--color-outline)]" />
            <span>Ranked by amount received, not advertised fee</span>
            <span className="w-1 h-1 rounded-full bg-[var(--color-outline)]" />
            <Link href="/methodology" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">How we calculate this</Link>
          </div>
        </Container>
      </section>

      {/* ─── How it works — researched, AI-citable passage (owns "exchange rate markup") ─── */}
      <section className="py-10 sm:py-14 border-b border-[var(--color-outline)]">
        <Container>
          <div className="max-w-4xl">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--color-on-surface)] tracking-[-0.025em] mb-4">
              How the comparison works
            </h2>
            <div className="text-sm sm:text-base text-[var(--color-on-surface-variant)] leading-relaxed space-y-4 max-w-[60ch]">
              <p>
                Every international transfer has two costs: the <strong className="text-[var(--color-on-surface)]">fee</strong> you can see, and the <strong className="text-[var(--color-on-surface)]">exchange-rate markup</strong> you usually can&apos;t. The markup is the gap between the mid-market rate — the real interbank midpoint you can check on Google — and the weaker rate a provider actually gives you. Work it out as{" "}
                <span className="font-medium text-[var(--color-on-surface)]">((mid-market rate − your quoted rate) ÷ mid-market rate) × 100</span>. If the mid-market is 1.30 and you&apos;re quoted 1.26, that&apos;s a 3.08% markup, and it&apos;s baked into the rate rather than shown as a line item.
            </p>
              <p>
                That&apos;s why a &quot;zero-fee&quot; transfer can cost more than one with a visible fee. On a $1,000 transfer, $0 fee with a 3% markup costs you <strong className="text-[var(--color-on-surface)]">$30</strong> — worse than a $10 fee on a near-mid-market rate, which costs just <strong className="text-[var(--color-on-surface)]">$15</strong>. And because the markup scales with size, 3% on a $10,000 transfer is $300. The only honest comparison is the <strong className="text-[var(--color-on-surface)]">amount the recipient actually receives</strong>, which already nets out both — the same all-in logic the World Bank uses, where the global average transfer still costs around 6.4% of the amount sent.
              </p>
              {/* The ranking rule stated on the page, not linked away to
                  /methodology — added 2026-09-20. The 2026-09-20 AI-citation
                  trial found the engines citing wise.com/compare and CFPB on
                  every "how do I compare" question while this page held 1.9%:
                  the prose above explains the *concept* of markup well, but
                  nothing here stated the rule this table actually applies, so
                  there was no passage to lift. Every figure is rendered from
                  its source of truth (MATERIALITY_BAND_PCT, SITE_STATS) so it
                  cannot drift from the code that ranks. */}
              <div className="rounded-2xl border border-[var(--color-outline)] bg-[var(--color-surface-dim)] p-5 sm:p-6 not-prose">
                <h3 className="text-md font-semibold text-[var(--color-on-surface)] mb-3">
                  How this table ranks providers
                </h3>
                <dl className="space-y-2.5 text-sm text-[var(--color-on-surface-variant)] leading-relaxed">
                  <div>
                    <dt className="inline font-medium text-[var(--color-on-surface)]">Sort key. </dt>
                    <dd className="inline">
                      Amount received in the destination currency, computed as
                      (send amount &minus; fee) &times; the provider&apos;s
                      quoted rate. Highest payout ranks first.
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-[var(--color-on-surface)]">Tie-break. </dt>
                    <dd className="inline">
                      Payouts within {MATERIALITY_BAND_PCT}% of each other move
                      by more than that between refreshes, so we treat them as
                      tied and list the higher-rated provider first. Anything
                      outside that band keeps strict payout order.
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-[var(--color-on-surface)]">Refresh. </dt>
                    <dd className="inline">
                      Every {SITE_STATS.refreshHours} hours, from provider APIs
                      and calculators, merged by source priority (direct API,
                      then aggregator, then fallback). Providers without fresh
                      data for your pair are flagged rather than silently
                      dropped.
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-[var(--color-on-surface)]">Not a factor. </dt>
                    <dd className="inline">
                      Commercial relationships. A partner cannot buy a higher
                      position, and the partner tie-break that once existed was
                      removed after it changed no ordering in 72 measured runs.
                    </dd>
                  </div>
                  <div>
                    <dt className="inline font-medium text-[var(--color-on-surface)]">Standard. </dt>
                    <dd className="inline">
                      The amount received is the same figure US law already
                      requires a provider to disclose before you pay (
                      <a
                        href="https://www.consumerfinance.gov/rules-policy/regulations/1005/31/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2"
                      >
                        CFPB Regulation E &sect;&nbsp;1005.31
                      </a>
                      ) &mdash; we compute it across{" "}
                      {atLeast(SITE_STATS.liveProviders)} providers at once, which
                      no disclosure rule requires anyone to do. Full detail in our{" "}
                      <Link href="/methodology" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">
                        methodology
                      </Link>
                      .
                    </dd>
                  </div>
                </dl>
              </div>
              <p>
                Markups vary sharply by provider type. Specialist apps like Wise pass on the mid-market rate and charge a small transparent fee (often ~0.4–0.6%); remittance apps such as Remitly typically add ~1–3% to the rate but win on instant cash pickup, mobile wallets and first-transfer promotions to corridors like India, the Philippines and Mexico. Banks run ~2–4.5%, and PayPal/Xoom sit higher still. Our tool above runs your exact amount and currency pair through current scraped rates so you don&apos;t have to do the arithmetic.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* ─── Head-to-head — tight chip grid, no card chrome ─── */}
      <section className="py-10 sm:py-14 bg-[var(--color-surface-dim)] border-y border-[var(--color-outline)]">
        <Container>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[var(--color-on-surface)] tracking-[-0.025em] mb-2">
            {t("headToHeadHeading")}
          </h2>
          <p className="text-sm text-[var(--color-on-surface-variant)] mb-8">In-depth, hand-written breakdowns — fees, rates, speed and our verdict.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {matchups.map((c) => (
              <Link
                key={c.slug}
                href={`/compare/${c.slug}`}
                hub="/compare"
                className="group flex min-w-0 items-center justify-between gap-2 p-3.5 rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)] hover:border-[var(--color-on-surface)]/30 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex -space-x-1.5 shrink-0">
                    <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[var(--color-surface)] bg-white">
                      <Image src={c.logoA} alt={c.nameA} width={32} height={32} className="w-full h-full object-contain p-1" />
                    </div>
                    <div className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-[var(--color-surface)] bg-white">
                      <Image src={c.logoB} alt={c.nameB} width={32} height={32} className="w-full h-full object-contain p-1" />
                    </div>
                  </div>
                  <span className="text-2sm font-medium text-[var(--color-on-surface)] truncate">{c.nameA} vs {c.nameB}</span>
                </div>
                <span className="text-[var(--color-on-surface-variant)] text-xs shrink-0 group-hover:text-[var(--color-on-surface)] transition-colors">&rarr;</span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* ─── Measured head-to-heads (round-4 brief §0.3) ─── */}
      <section className="py-10 sm:py-14" aria-labelledby="measured-head-to-heads">
        <Container>
          <div className="max-w-4xl">
            <h2 id="measured-head-to-heads" className="text-2xl sm:text-3xl font-semibold text-[var(--color-on-surface)] tracking-[-0.025em] mb-2">
              Who pays more, pair by pair: our measured head-to-heads
            </h2>
            <p className="text-sm text-[var(--color-on-surface-variant)] mb-5 leading-relaxed max-w-[60ch]">
              {`Each comparison prices both providers on the same ${COMPARISON_CORRIDORS.length} routes: ${COMPARISON_CORRIDORS.map(routeLabel).join(", ")}. A route counts only where both quote it, and the winner is the one whose recipient gets more after the fee and the exchange rate. The gap is the median difference in what arrives across the routes both cover.`}
            </p>
            <div className="overflow-x-auto rounded-xl border border-[var(--color-outline)]">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[var(--color-surface-dim)] text-left text-[var(--color-on-surface-variant)]">
                    <th scope="col" className="px-4 py-2.5 font-medium">Comparison</th>
                    <th scope="col" className="px-4 py-2.5 font-medium text-right">Routes both quote</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Pays more on more routes</th>
                    <th scope="col" className="px-4 py-2.5 font-medium text-right">Median gap</th>
                  </tr>
                </thead>
                <tbody>
                  {measuredHeadToHeads().map((row) => (
                    <tr key={row.href} className="border-t border-[var(--color-outline)]">
                      <td className="px-4 py-2.5">
                        <Link href={row.href} hub="/compare" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">{`${row.a} vs ${row.b}`}</Link>
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{`${row.priced} of ${COMPARISON_CORRIDORS.length}`}</td>
                      <td className="px-4 py-2.5">
                        {row.priced === 0
                          ? "Not priced on these routes"
                          : row.winsA === row.winsB
                            ? `Level, ${row.winsA}–${row.winsB}`
                            : `${row.winsA > row.winsB ? row.a : row.b}, ${Math.max(row.winsA, row.winsB)}–${Math.min(row.winsA, row.winsB)}`}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{row.priced && row.medGap !== null ? `${row.medGap.toFixed(2)}%` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-[var(--color-on-surface-variant)] mt-3 leading-relaxed max-w-[60ch]">
              {`Quotes as of ${getDataFreshnessDate()}. A pair that wins most routes can still lose yours: open the comparison, or price your own amount in the tool above.`}
            </p>
          </div>
        </Container>
      </section>

      {/* ─── FAQ — question-format (Bing high-CTR pattern), deduped vs [slug] article FAQs ─── */}
      <section className="py-10 sm:py-14">
        <Container>
          <div className="max-w-4xl">
            <h2 className="text-2xl sm:text-3xl font-semibold text-[var(--color-on-surface)] tracking-[-0.025em] mb-6">
              Comparing money transfers: FAQ
            </h2>
            <div className="space-y-3">
              {COMPARE_FAQS.map((faq) => (
                <details key={faq.q} className="group border border-[var(--color-outline)] rounded-xl overflow-hidden">
                  <summary className="flex items-center justify-between cursor-pointer px-5 py-4 list-none text-md font-semibold text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)] transition-colors select-none">
                    {faq.q}
                    <svg className="w-4 h-4 shrink-0 ml-4 text-[var(--color-on-surface-muted)] group-open:rotate-180 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </summary>
                  <div className="px-5 pb-5 pt-1 text-sm text-[var(--color-on-surface-variant)] leading-relaxed border-t border-[var(--color-outline)]">
                    <p className="max-w-[60ch]">{faq.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Paid partner spotlight, below the hub's own content (round-4 brief
          §0.3: sponsored blocks under the main content). No single corridor is
          in scope, so this renders the no-quote variant: site-wide measured
          facts, no numbers. */}
      <SponsorGeoSwap surface="compare-hub" variant="section">
        <PartnerFeatureBlock source="taptap_spotlight:compare" variant="section" />
      </SponsorGeoSwap>

      {/* ─── Cross-links — three columns, plain text ─── */}
      <section className="py-10 sm:py-14 border-t border-[var(--color-outline)]">
        <Container>
          <div className="grid sm:grid-cols-3 gap-8">
            <div>
              <h3 className="text-[11px] font-semibold text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-3">Tools</h3>
              <ul className="space-y-2">
                <li><Link href="/send-money" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">Compare rates calculator</Link></li>
                <li><Link href="/companies" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">All provider reviews</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-3">Popular corridors</h3>
              <ul className="space-y-2">
                <li><Link href="/send-money/usa-to-india" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">USA to India</Link></li>
                <li><Link href="/send-money/usa-to-pakistan" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">USA to Pakistan</Link></li>
                <li><Link href="/send-money/usa-to-philippines" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">USA to Philippines</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[11px] font-semibold text-[var(--color-on-surface-variant)] uppercase tracking-wider mb-3">Guides</h3>
              <ul className="space-y-2">
                <li><Link href="/guides/cheapest-way-to-send-money-internationally" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">Cheapest way to send money</Link></li>
                <li><Link href="/guides/exchange-rate-markup-explained" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">Exchange rates explained</Link></li>
                <li><Link href="/guides" className="text-sm text-[var(--color-on-surface)] hover:text-[var(--color-primary)]">All guides</Link></li>
              </ul>
            </div>
          </div>
          <PolicyLinks current="/compare" />
        </Container>
      </section>
    </>
  );
}
