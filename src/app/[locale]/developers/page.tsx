import type { Metadata } from "next";
import styles from "./developers.module.css";
import Link from "@/components/EligibleLink";
import Container from "@/components/Container";
import ApiPlayground from "@/components/ApiPlayground";
import ApiKeyForm from "@/components/ApiKeyForm";
import { PageByline } from "@/components/PageByline";
import { API_PLANS, API_USE_CASES, FREE_DAILY_LIMIT } from "@/data/api-plans";
import { currencies, sendCurrencies } from "@/data/providers";
import { EDITORIAL_AUTHOR_SLUG, pageUpdated } from "@/lib/content-dates";
import { DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { setLinkSource } from "@/lib/link-eligibility";
import { API_LICENCE, API_REQUESTS_PER_MINUTE, buildPublicQuotes, publicAccess } from "@/lib/public-api";
import { robotsFor } from "@/lib/seo-indexing";
import { seoDescription } from "@/lib/seo-title";
import { COVERAGE } from "@/lib/site-stats";

const SITE_URL = "https://sendmoneycompare.com";
const PATH = "/developers";
const DESCRIPTION = `Money transfer quotes and mid-market rate history as clean JSON: ${COVERAGE.providers} across ${COVERAGE.corridors}. Free with a key sent to your inbox; paid plans on a waitlist.`;

export const metadata: Metadata = {
  title: "Money Transfer Data API: Quotes and Rate History",
  description: seoDescription(DESCRIPTION),
  alternates: { canonical: `${SITE_URL}${PATH}` },
  // Open to Bing from launch (BING_NEW_PAGES) and to Google from release batch
  // 4, 2026-11-15 (search-engine-routes.ts), so robotsFor() returns the default.
  robots: robotsFor(PATH),
  openGraph: {
    title: "SendMoneyCompare Data API",
    description: DESCRIPTION,
    url: `${SITE_URL}${PATH}`,
    type: "website",
    images: DEFAULT_OG_IMAGES,
  },
};

const DATASETS = [
  { name: "Remittance Cost Index", csv: "/data/remittance-cost-index.csv" },
  { name: "Bank vs app transfer cost", csv: "/data/bank-vs-app-cost.csv" },
  { name: "Transfer cost by amount", csv: "/data/transfer-cost-by-amount.csv" },
  { name: "Provider Consistency Index", csv: "/data/provider-consistency.csv" },
  { name: "SendScore by corridor", csv: "/data/sendscore.csv" },
  { name: "Delivery speed, promised vs paid out", csv: "/data/delivery-speed.csv" },
  { name: "Day-of-week markup", csv: "/data/weekend-markup.csv" },
  { name: "Business FX cost", csv: "/data/business-fx-cost.csv" },
  { name: "Reader savings", csv: "/data/reader-savings.csv" },
  { name: "Daily mid-market rates", csv: "/data/midmarket-rates.csv" },
];

const CLEAN_STEPS = [
  "A provider's own API or calculator outranks comparison feeds: a feed's row is used only when the provider's own is missing or more than a day older.",
  "Rows more than 72 hours behind the newest are set aside as stale, and rows that cannot be true (better than the interbank rate, impossible fees) are quarantined.",
  "Every row is restated to one convention: what the recipient gets for a total outlay of the amount you ask for, fee included.",
  "Promotional first-transfer rates are kept apart from the standard rate, in their own field.",
  "Markups are measured against the mid-market rate we price with, and speed is null when a provider publishes none: we never fill in a delivery time.",
];

const FAQ = [
  {
    q: "Is the Data API free?",
    a: `Yes. The two v1 endpoints and the CSV datasets are free under ${API_LICENCE.name}: use them commercially or not, as long as you credit SendMoneyCompare with a link. The endpoints need a free key: give us an email and the key arrives in your inbox; add it to every request as the key parameter. The paid plans add higher volume, longer history, bulk exports and support.`,
  },
  {
    q: "Why does every request need a key?",
    a: "So we know who builds on the data. We email key holders before anything in v1 changes, and what you tell us decides which routes, amounts and fields come next. A request without a key is refused with a 401 that says how to get one. The live demo on this page is the only exception.",
  },
  {
    q: "How fresh is the data?",
    a: "Quotes are collected every 6 hours and published to the site and the API at most once a day. Each response says when its quotes were collected (collectedAt) and which mid-market rate it used (midMarket.asOf), so you never have to guess.",
  },
  {
    q: "Where do the quotes come from?",
    a: "From providers' own APIs and calculators first, then from comparison feeds where a provider has no public calculator, merged by source tier and checked as described above. Our methodology page describes the sources and the checks.",
  },
  {
    q: "Are there limits on a free key?",
    a: `Yes. A free key makes up to ${FREE_DAILY_LIMIT} requests a day (UTC) that reach our servers; repeats of the same URL within the hour are usually answered from our cache and do not count. Past that the API answers 429 until midnight UTC. Every IP address is also limited to ${API_REQUESTS_PER_MINUTE} requests a minute. Need more? Reply to the email your key came in and tell us what you are building: until the paid plans open, we raise limits by hand.`,
  },
  {
    q: "When do the paid plans launch, and can the prices change?",
    a: "The prices shown are planned and may change before launch. Pick a paid plan when you get your free key and you hear first: we email you when that plan opens, before the public launch. Tell us the routes, amounts and fields you need in the form; that is what decides what ships first.",
  },
];

export default function DevelopersPage() {
  setLinkSource(PATH); // Bing-only pages may link each other (link-eligibility.ts)

  const sample = buildPublicQuotes("USD", "INR", 1000, publicAccess("demo"));
  const sampleBody = JSON.stringify(sample, null, 2);
  const toPicker = (list: readonly { code: string; name: string }[]) => list.map((c) => ({ code: c.code, name: c.name }));

  const webApiSchema = {
    "@context": "https://schema.org",
    "@type": "WebAPI",
    name: "SendMoneyCompare Data API",
    description: DESCRIPTION,
    url: `${SITE_URL}${PATH}`,
    documentation: `${SITE_URL}${PATH}`,
    termsOfService: `${SITE_URL}/terms`,
    license: API_LICENCE.url,
    provider: { "@id": `${SITE_URL}/#organization` },
  };

  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webApiSchema) }} />

      <section className={styles.hero}>
        <Container>
          <div className="py-12 sm:py-20 max-w-3xl">
            <p className="text-sm font-medium text-[var(--color-primary)]">SendMoneyCompare Data API</p>
            <h1 className="mt-2 text-4xl sm:text-5xl font-bold text-[var(--color-on-surface)]">
              Money transfer prices, as clean JSON
            </h1>
            <p className="mt-4 text-lg text-[var(--color-on-surface-variant)] max-w-[60ch]">
              The quotes our comparison ranks, from {COVERAGE.providers} across {COVERAGE.corridors}, and daily
              mid-market history for every pair. Free with a key: give us an email and the key arrives in your inbox.
              Paid plans with history and exports are coming.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#demo" className="rounded-full bg-[var(--color-cta)] px-5 py-3 text-sm font-medium text-[var(--color-cta-text)] hover:opacity-90">
                Try the live demo
              </a>
              <a
                href="#key"
                className="rounded-full border border-[var(--color-outline)] bg-[var(--color-surface)] px-5 py-2.5 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)]"
              >
                Get a free API key
              </a>
            </div>
            <div className="mt-6">
              <PageByline authorSlug={EDITORIAL_AUTHOR_SLUG} updated={pageUpdated(PATH)} cadence="Quotes collected every 6 hours" />
            </div>
          </div>
        </Container>
      </section>

      <Container>
        <nav aria-label="Developer sections" className={styles.sectionNav}>
          <a href="#demo">API playground</a>
          <a href="#endpoints">Endpoints & datasets</a>
          <a href="#quality">Data quality</a>
          <a href="#pricing">Pricing</a>
          <a href="#key">Free API key</a>
          <a href="#faq">FAQ</a>
        </nav>
        <div className="py-10 sm:py-14 space-y-14 sm:space-y-20">
          <section id="demo" className="scroll-mt-24">
            <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-2">Try the Data API live</h2>
            <p className="text-[var(--color-on-surface-variant)] mb-5 max-w-[60ch]">
              Pick a route and an amount and send a real request to the public endpoint. What you see is exactly what
              your code would get back.
            </p>
            <ApiPlayground
              sendCurrencies={toPicker(sendCurrencies)}
              receiveCurrencies={toPicker(currencies)}
              initial={{ from: "USD", to: "INR", amount: 1000, body: sampleBody }}
            />
          </section>

          <section id="endpoints" className="scroll-mt-24">
            <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-4">Free endpoints you can call today</h2>
            <div className="overflow-x-auto rounded-2xl border border-[var(--color-outline)]">
              <table className={styles.endpoints}>
                <thead className="bg-[var(--color-surface-dim)] text-left text-[var(--color-on-surface-variant)]">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Request</th>
                    <th scope="col" className="px-4 py-3 font-medium">Returns</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-outline)]">
                  <tr>
                    <td className="px-4 py-3 font-mono text-xs align-top break-all">GET /api/v1/quotes?from=USD&amp;to=INR&amp;amount=1000</td>
                    <td className="px-4 py-3 text-[var(--color-on-surface-variant)]">
                      Every provider the comparison shows for the route, in its order (by payout; payouts within 0.1%
                      count as tied and are ordered by rating): fee, exchange rate, amount received, markup over
                      mid-market, published speed, and any first-transfer rate.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-xs align-top break-all">GET /api/v1/history?from=USD&amp;to=INR</td>
                    <td className="px-4 py-3 text-[var(--color-on-surface-variant)]">
                      Daily mid-market rates for the pair, oldest first.
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-3 font-mono text-xs align-top break-all">GET /data/&lt;dataset&gt;.csv</td>
                    <td className="px-4 py-3 text-[var(--color-on-surface-variant)]">
                      The datasets behind our{" "}
                      <Link href="/research" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">
                        research
                      </Link>
                      , listed below.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4 text-sm text-[var(--color-on-surface-variant)] max-w-[60ch]">
              {`JSON, CORS open, no cookies. Every request needs your free key: add &key=… (the live demo above is the only exception). A free key makes ${FREE_DAILY_LIMIT} requests a day, and each IP ${API_REQUESTS_PER_MINUTE} a minute. Licence ${API_LICENCE.name}: credit “${API_LICENCE.attribution}” with a link. Machine-readable description:`}{" "}
              <a href="/openapi.json" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">
                openapi.json
              </a>
              .
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2 text-sm">
              {DATASETS.map((d) => (
                <li key={d.csv} className="rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)]">
                  <a href={d.csv} className="flex h-full items-center justify-between gap-3 p-4 text-[var(--color-primary)] hover:underline">
                    {d.name}{" "}<span className="shrink-0 text-xs text-[var(--color-on-surface-muted)]">CSV ↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          <section id="quality" className="scroll-mt-24 max-w-3xl">
            <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-4">What clean means in our quotes</h2>
            <p className="text-[var(--color-on-surface-variant)] mb-4 max-w-[60ch]">
              Raw quotes from many sources disagree on what a fee includes and when a rate was taken. Before a quote
              reaches the comparison or the API:
            </p>
            <ol className="list-decimal pl-6 space-y-2 text-[var(--color-on-surface-variant)] max-w-[60ch]">
              {CLEAN_STEPS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <p className="mt-4 text-sm text-[var(--color-on-surface-variant)]">
              The full rules are in our{" "}
              <Link href="/methodology" className="text-[var(--color-primary)] underline underline-offset-2 hover:decoration-2">
                methodology
              </Link>
              .
            </p>
          </section>

          <section id="pricing" className="scroll-mt-24">
            <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-2">Data API plans and planned pricing</h2>
            <p className="text-[var(--color-on-surface-variant)] mb-6 max-w-[60ch]">
              Free works today, with a key. Paid plans are planned and their prices may change before launch.
            </p>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {API_PLANS.map((p) => (
                <div
                  key={p.id}
                  className={`flex flex-col rounded-2xl border p-5 ${
                    p.id === "developer" ? "border-[var(--color-primary)] shadow-md" : "border-[var(--color-outline)]"
                  } bg-[var(--color-surface)]`}
                >
                  <p className="text-sm font-semibold text-[var(--color-on-surface)]">{p.name}</p>
                  <p className="mt-2 text-3xl font-bold text-[var(--color-on-surface)]">
                    {p.monthlyUsd === null ? "Custom" : `$${p.monthlyUsd}`}
                    {p.monthlyUsd ? <span className="text-sm font-normal text-[var(--color-on-surface-variant)]">{" "}/ month</span> : null}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-on-surface-variant)]">
                    {p.available ? p.tagline : `${p.tagline} · planned`}
                  </p>
                  <ul className="mt-4 flex-1 space-y-2 text-sm text-[var(--color-on-surface-variant)]">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <span aria-hidden="true" className="text-[var(--color-primary)]">✓</span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <a
                    href={p.available ? "#key" : `#join-${p.id}`}
                    className={`mt-5 min-h-11 rounded-full px-4 py-2 text-center text-sm font-medium ${
                      p.id === "developer"
                        ? "bg-[var(--color-cta)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-hover)]"
                        : "border border-[var(--color-outline)] text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)]"
                    }`}
                  >
                    {p.available ? "Get a free key" : p.monthlyUsd === null ? "Talk to us" : "Join the waitlist"}
                  </a>
                </div>
              ))}
            </div>
          </section>

          <section id="key" className={styles.waitlist}>
            <div>
              {/* Older links to the waitlist land here. */}
              <span id="waitlist" aria-hidden="true" className="block scroll-mt-24" />
              <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[var(--color-primary)]">Build with us</p>
              <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-2">Get a free Data API key</h2>
              <p className="text-[var(--color-on-surface-variant)] mb-5">
                One email and the key arrives in your inbox. Every request needs one, and a free key makes{" "}
                {FREE_DAILY_LIMIT}{" "}requests a day; reply to the email if you need more. Tell us what you are
                building: the routes and fields people ask for decide what the paid plans ship first.
              </p>
            </div>
            <ApiKeyForm
              plans={API_PLANS.map((p) => ({
                id: p.id,
                label: p.monthlyUsd === null ? `${p.name} (custom)` : p.monthlyUsd === 0 ? "No, the free key is enough" : `${p.name} ($${p.monthlyUsd}/month, planned)`,
              }))}
              useCases={API_USE_CASES.map((u) => ({ id: u.id, label: u.label }))}
            />
          </section>

          <section id="faq" className="scroll-mt-24 max-w-3xl mx-auto">
            <h2 className="text-2xl font-bold text-[var(--color-on-surface)] mb-4">Data API: questions before you build</h2>
            <div className="divide-y divide-[var(--color-outline)] rounded-2xl border border-[var(--color-outline)]">
              {FAQ.map((f) => (
                <details key={f.q} className="group p-4">
                  <summary className="cursor-pointer font-medium text-[var(--color-on-surface)]">{f.q}</summary>
                  <p className="mt-2 text-sm text-[var(--color-on-surface-variant)] max-w-[60ch]">{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </Container>
    </div>
  );
}
