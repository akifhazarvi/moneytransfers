import { seoDescription } from "@/lib/seo-title";
import { notFound } from "next/navigation";
import Link from "@/components/EligibleLink";
import { isLinkEligible, setLinkSource } from "@/lib/link-eligibility";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import Container from "@/components/Container";
import Breadcrumb from "@/components/Breadcrumb";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { breadcrumbSchema, faqSchema } from "@/lib/structured-data";
import { CASHOUT_COUNTRIES, getCashoutCountry } from "@/data/cashout-countries";
import { getCountryOfframps, getBeatsMidMarket, isBitcoinRail } from "@/lib/crypto-rails";
import { robotsFor } from "@/lib/seo-indexing";
import { PageByline } from "@/components/PageByline";
import { CASH_OUT_CONTENT_DATE, EDITORIAL_AUTHOR_SLUG, familyPageDate, longDay } from "@/lib/content-dates";
import { getCorridorSlug } from "@/data/corridors";
import { corridorPageRenders } from "@/lib/route-map";

// Live rail figures refresh with each scrape (6h); editorial is stable.
export const revalidate = 21600;
export const dynamicParams = false; // only the gated, substance-checked countries

const SITE_URL = "https://sendmoneycompare.com";

export function generateStaticParams() {
  return CASHOUT_COUNTRIES.map((c) => ({ country: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; country: string }>;
}): Promise<Metadata> {
  const { locale, country: slug } = await params;
  const c = getCashoutCountry(slug);
  if (!c) return {};
  const title = `Cash Out Crypto in ${c.country} (2026) — Cheapest USDT/USDC Off-Ramp`;
  const description = `The cheapest way to cash out USDT, USDC and Bitcoin to ${c.currency} in ${c.country} right now — live all-in costs across ${c.localExchanges.slice(0, 2).join(" and ")}, plus how it works and the tax reality.`;
  return {
    title,
    description: seoDescription(description),
    keywords: [
      `cash out crypto ${c.country.toLowerCase()}`,
      `sell usdt ${c.currency.toLowerCase()}`,
      `usdc to ${c.currency.toLowerCase()}`,
      `crypto off-ramp ${c.country.toLowerCase()}`,
      `cheapest way to convert crypto to ${c.currency.toLowerCase()}`,
    ],
    // 2026-09-24: opened by the round-2 freelance brief (owner decision) —
    // robots now comes from routeIsIndexable(), the same predicate that drives
    // the X-Robots-Tag header and sitemap membership.
    robots: locale === "en" ? robotsFor(`/cash-out/${slug}`) : { index: false, follow: true },
    alternates: getAlternates(`cash-out/${slug}`, locale),
    openGraph: { title, description, url: `${SITE_URL}/cash-out/${slug}`, type: "article",
      images: DEFAULT_OG_IMAGES,
    },
  };
}

export default async function CashOutCountryPage({
  params,
}: {
  params: Promise<{ locale: string; country: string }>;
}) {
  const { locale, country: slug } = await params;
  setRequestLocale(locale);
  setLinkSource(`/cash-out/${slug}`); // Bing-only pages may link each other (link-eligibility.ts)
  const c = getCashoutCountry(slug);
  if (!c) notFound();

  const offramps = getCountryOfframps(c.currency, 1000);
  const collectedDay = offramps.map((o) => o.rail.dateCollected).filter(Boolean).sort().at(-1);
  const beats = getBeatsMidMarket(c.currency, 1000);
  // Soft-404 guard: no live data → the page would be thin editorial only. Don't render.
  if (offramps.length === 0) notFound();

  const best = offramps[0].rail;
  // A price above mid-market is a rebate only where it is not a taxed local
  // premium (India's premiumNote, cashout-countries.ts).
  const premium = c.premiumNote ?? null;
  const aboveMid = (r: { feePercent: number }) =>
    `${Math.abs(r.feePercent).toFixed(2)}% above mid-market${premium ? ", before tax" : ""}`;
  const bestFmt = best.feePercent <= 0
    ? premium ? aboveMid(best) : `${aboveMid(best)} (a rebate)`
    : `${best.feePercent.toFixed(2)}% all-in`;

  const faqs = c.faqs ?? [
    {
      question: `What's the cheapest way to cash out USDT in ${c.country}?`,
      answer: `${best.offRamp}, at ${bestFmt} on a $1,000-equivalent transfer into ${c.currency} over ${best.chainName}. ${c.cashoutMethod}`,
    },
    {
      question: `How do I convert stablecoins to ${c.currency}?`,
      answer: c.cashoutMethod,
    },
    {
      question: `Is cashing out crypto legal in ${c.country}?`,
      answer: c.regulatoryNote,
    },
    {
      question: `Is crypto actually cheaper than a bank transfer to ${c.country}?`,
      answer:
        premium
          ? `${premium} ${c.watchOut}`
          : beats.length > 0
          ? `On ${beats.length} of our source currencies, yes: the ${c.country} rail pays above mid-market, so more ${c.currency} than even a perfect bank rate. ${c.watchOut}`
          : `Sometimes: rails into ${c.country} compete but don't always beat the best app. ${c.watchOut}`,
    },
  ];

  const breadcrumbs = breadcrumbSchema([
    { name: "Home", href: "/" },
    { name: "Cash out crypto", href: "/cash-out" },
    { name: `${c.country}`, href: `/cash-out/${slug}` },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(faqs)) }} />

      {/* HERO */}
      <section className="bg-[var(--color-surface)] pt-8 pb-6 border-b border-[var(--color-outline)]">
        <Container>
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Cash out crypto", href: "/cash-out" },
              { label: c.country },
            ]}
          />
          <div className="max-w-3xl mt-4">
            <span className="inline-block text-2xs font-bold uppercase tracking-widest text-[var(--color-primary)] bg-[var(--color-primary-surface)] px-2.5 py-1 rounded-full">
              Live off-ramp data · collected every 6h
            </span>
            <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-[var(--color-on-surface)] tracking-tight text-balance">
              {c.flag} Cash out crypto in {c.country}
            </h1>
            {/* Round-3 QA item 7: author and the template's content date (its
                sitemap lastmod); the quotes' own collection day beside it.
                Between the H1 and the intro, with the currency inside the
                data line and the link, so the byline adds no run of text the
                seven cash-out pages share (rule 3; check:duplication). */}
            <div className="mt-3">
              <PageByline
                authorSlug={EDITORIAL_AUTHOR_SLUG}
                updated={familyPageDate(`/cash-out/${slug}`, CASH_OUT_CONTENT_DATE)}
                cadence={collectedDay ? `${c.currency} off-ramp quotes collected ${longDay(collectedDay)}` : null}
                sourcesLabel={`How we price ${c.currency} off-ramps`}
              />
            </div>
            <p className="mt-3 text-lg text-[var(--color-on-surface-variant)]">
              USDT, USDC{isBitcoinRail(best) ? " and Bitcoin" : ""} into {c.currency}: live all-in cost, how {c.demonym}{" "}
              recipients cash out, and {c.country}&apos;s tax position.
            </p>
          </div>
        </Container>
      </section>

      {/* ABOVE MID-MARKET, BEFORE TAX — a taxed local premium is explained, not sold as a gain */}
      {premium && beats.length > 0 && (
        <section className="py-6 bg-[var(--color-surface-dim)] border-b border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-on-surface-variant)]">
                Above mid-market, before tax
              </p>
              <p className="mt-1 text-[var(--color-on-surface)]">
                Best route now:{" "}
                <strong>
                  {beats[0].sendCurrency} → {c.currency} via {beats[0].offRamp}, {aboveMid(beats[0])}
                </strong>
                . {premium}
              </p>
            </div>
          </Container>
        </section>
      )}

      {/* "BEATS MID-MARKET" HOOK — only when true, and only with real data */}
      {!premium && beats.length > 0 && (
        <section className="py-6 bg-[var(--color-success-surface)]/30 border-b border-[var(--color-outline)]">
          <Container>
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-success-dark)]">
                The recipient can earn a premium
              </p>
              <p className="mt-1 text-[var(--color-on-surface)]">
                On <strong>{beats.length}</strong> corridor{beats.length > 1 ? "s" : ""} into {c.country}, crypto pays
                above mid-market: <strong>more {c.currency}</strong> than a flawless bank rate. Best now:{" "}
                <strong>
                  {beats[0].sendCurrency} → {c.currency} via {beats[0].offRamp}, {Math.abs(beats[0].feePercent).toFixed(2)}% above mid-market
                </strong>
                .
              </p>
            </div>
          </Container>
        </section>
      )}

      {/* LIVE OFF-RAMP TABLE */}
      <section className="py-8">
        <Container>
          <div className="max-w-3xl">
            <h2 className="text-xl font-bold text-[var(--color-on-surface)]">
              {c.currency} off-ramps, cheapest first
            </h2>
            <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">
              Per $1,000 equivalent into {c.currency}, on-ramp fee, network fee and sell spread combined;{" "}
              {premium ? "a price above mid-market is the local premium explained above, before tax." : "below zero beats mid-market."}
            </p>
            <div className="mt-4 overflow-x-auto rounded-2xl ring-1 ring-[var(--color-outline)]/60">
              <table className="w-full text-sm min-w-[520px]">
                <thead>
                  <tr className="bg-[var(--color-surface-dim)] text-left">
                    <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">Off-ramp exchange</th>
                    <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">Route</th>
                    <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)] text-right">All-in cost</th>
                    <th className="px-4 py-3 font-semibold text-[var(--color-on-surface-variant)]">Speed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-outline)]/60">
                  {offramps.slice(0, 8).map(({ offRamp, rail }, i) => (
                    <tr key={offRamp} className={i === 0 ? "bg-[var(--color-success-surface)]/20" : ""}>
                      <td className="px-4 py-3 font-semibold text-[var(--color-on-surface)]">
                        {offRamp}
                        {i === 0 && (
                          <span className="ml-2 text-2xs font-bold uppercase tracking-wide bg-[var(--color-success-fill)] text-white px-1.5 py-0.5 rounded">
                            Cheapest
                          </span>
                        )}
                        {isBitcoinRail(rail) && (
                          <span className="ml-1.5 text-xs font-bold uppercase tracking-wide bg-[var(--color-warning-surface)] text-[var(--color-warning-dark)] px-1.5 py-0.5 rounded">
                            BTC
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-on-surface-muted)] text-xs">
                        {rail.sendCurrency} → {rail.chainName} ({rail.token}) → {c.currency}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold tabular-nums ${rail.feePercent <= 0 && !premium ? "text-[var(--color-success-dark)]" : "text-[var(--color-on-surface)]"}`}>
                        {rail.feePercent <= 0
                          ? premium ? `${Math.abs(rail.feePercent).toFixed(2)}% above mid` : `+${Math.abs(rail.feePercent).toFixed(2)}%`
                          : `${rail.feePercent.toFixed(2)}%`}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-on-surface-muted)] text-xs">{rail.deliveryTime || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-2xs text-[var(--color-on-surface-muted)]">
              Live order books and network fees; {c.country}, not financial advice.
            </p>
          </div>
        </Container>
      </section>

      {/* UNIQUE EDITORIAL — the anti-thin-content substance */}
      <section className="pb-12">
        <Container>
          <div className="max-w-3xl space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[var(--color-on-surface)]">How cashing out works in {c.country}</h2>
              <p className="mt-2 text-[var(--color-on-surface-variant)]">{c.cashoutMethod}</p>
              <p className="mt-2 text-sm text-[var(--color-on-surface-muted)]">
                Exchange names to check for current {c.currency} withdrawal availability: {c.localExchanges.join(", ")}.
              </p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[var(--color-on-surface)]">Who cashes out crypto in {c.country} — and why</h2>
              <p className="mt-2 text-[var(--color-on-surface-variant)]">{c.whoAndWhy}</p>
            </div>

            <div className="rounded-xl bg-[#fff7ed] ring-1 ring-[#fed7aa] p-4">
              <p className="text-sm font-bold text-[#b45309]">⚠ Watch out in {c.country}</p>
              <p className="mt-1 text-sm text-[var(--color-on-surface-variant)]">{c.watchOut}</p>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[var(--color-on-surface)]">Is it legal &amp; taxed in {c.country}?</h2>
              <p className="mt-2 text-[var(--color-on-surface-variant)]">{c.regulatoryNote}</p>
              {c.sources && <ul className="mt-3 space-y-1 text-sm">{c.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="underline">{source.label}</a></li>)}</ul>}
            </div>

            <div>
              <h2 className="text-xl font-bold text-[var(--color-on-surface)]">Prefer a normal transfer to {c.country}?</h2>
              <p className="mt-2 text-[var(--color-on-surface-variant)]">
                Or skip crypto: {c.topSourceCurrencies[0]} → {c.currency} through a licensed provider, live rates below.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.topSourceCurrencies.map((src) => (
                  <a
                    key={src}
                    // The corridor's own page where one renders, not a
                    // /send-money parameter URL that canonicalises away.
                    href={(() => {
                      const cs = getCorridorSlug(src, c.currency);
                      // ...and only one Google may index (CLAUDE.md rule 14).
                      return cs && corridorPageRenders(cs) && isLinkEligible(`/send-money/${cs}`) ? `/send-money/${cs}` : `/send-money#from=${src}&to=${c.currency}`;
                    })()}
                    className="inline-flex items-center h-9 px-4 rounded-full bg-[var(--color-surface)] ring-1 ring-[var(--color-outline)] text-sm font-medium text-[var(--color-on-surface)] hover:ring-[var(--color-primary-light)] transition-colors"
                  >
                    Compare {src} → {c.currency} →
                  </a>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold text-[var(--color-on-surface)]">{c.country} crypto cash-out questions</h2>
              <div className="mt-3 divide-y divide-[var(--color-outline)]/70 rounded-2xl ring-1 ring-[var(--color-outline)]/60 overflow-hidden">
                {faqs.map((f) => (
                  <details key={f.question} className="group bg-[var(--color-surface)]">
                    <summary className="flex items-center justify-between gap-3 cursor-pointer px-4 sm:px-5 py-4 text-sm font-semibold text-[var(--color-on-surface)] list-none">
                      {f.question}
                      <span className="text-[var(--color-on-surface-muted)] transition-transform group-open:rotate-45 text-lg leading-none">+</span>
                    </summary>
                    <p className="px-4 sm:px-5 pb-4 text-sm text-[var(--color-on-surface-variant)]">{f.answer}</p>
                  </details>
                ))}
              </div>
            </div>

            <p className="text-sm text-[var(--color-on-surface-variant)]">
              More:{" "}
              <Link className="underline" href="/cash-out">All cash-out countries</Link> ·{" "}
              <Link className="underline" href="/remittance-cost-index">Crypto vs bank cost index</Link> ·{" "}
              <Link className="underline" href="/tools/fx-markup-checker">FX Markup Checker</Link>
              {/* Sibling cash-out guides Google may index (brief §5.3, rule 14). */}
              {CASHOUT_COUNTRIES.filter((o) => o.slug !== c.slug && isLinkEligible(`/cash-out/${o.slug}`)).map((o) => (
                <span key={o.slug}>
                  {" "}·{" "}
                  <Link className="underline" href={`/cash-out/${o.slug}`}>Cash out in {o.country}</Link>
                </span>
              ))}
            </p>
          </div>
        </Container>
      </section>
    </>
  );
}
