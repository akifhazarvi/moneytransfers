import Link from "@/components/EligibleLink";
import { isLinkEligible, setLinkSource } from "@/lib/link-eligibility";
import { robotsFor } from "@/lib/seo-indexing";
import { postalAddress } from "@/lib/postal-address";
import { GONE_COMPANY_SLUGS } from "@/lib/gone-companies";
import Image from "next/image";
import { notFound } from "next/navigation";
import { providers } from "@/data/providers";

// Revalidate every 6 hours — matches scraper cadence
export const revalidate = 21600;
import { getProviderReview } from "@/data/provider-reviews";
import { getAuthorByName } from "@/data/authors";
import Container from "@/components/Container";
import Card from "@/components/Card";
import PartnerFeatureBlock from "@/components/PartnerFeatureBlock";
import SponsorGeoSwap from "@/components/SponsorGeoSwap";
import StatBox from "@/components/StatBox";
import ProsConsList from "@/components/ProsConsList";
import ProviderLink from "@/components/ProviderLink";
import RatingBadge from "@/components/RatingBadge";
import ComparisonWidget from "@/components/ComparisonWidget";
import CrossLinks from "@/components/CrossLinks";
import { ScrollTracker } from "@/components/ScrollTracker";
import { getGoUrl, publishedProviderWebsite } from "@/lib/affiliate";
import { generateQuotes } from "@/lib/quotes-engine";
import { trustpilotIndex } from "@/lib/unified-quotes";
import { getAlternates, DEFAULT_OG_IMAGES } from "@/lib/i18n-metadata";
import { generateProviderProfile } from "@/lib/provider-profile";
import { newsItems } from "@/data/news";
import { formatLocalDate } from "@/lib/format-date";
import { SUSPENDED_PROVIDERS } from "@/data/suspended-providers";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { fitTitle, seoDescription } from "@/lib/seo-title";
import { comparePageHref, alternativesPageRenders, companyPageRenders, corridorPageRenders } from "@/lib/route-map";
import { getCorridor } from "@/data/corridors";
import { PageByline } from "@/components/PageByline";
import { companyContentDate } from "@/lib/content-dates";
import { getCompanyEditorial } from "@/data/company-editorial";
import { renderDataTokens } from "@/lib/ratings-tokens";
import PropertyTransferIllustration from "@/components/PropertyTransferIllustration";
import SponsorCard from "@/components/SponsorCard";
import { activeSponsorship, featuredSponsorship } from "@/data/sponsorships";
import SponsorFeature from "@/components/SponsorFeature";
import { sponsorFeatureRoutes } from "@/lib/sponsor-feature";

interface Props {
  params: Promise<{ slug: string; locale: string }>;
}

// Without this, an unknown slug is rendered on demand and notFound() comes back
// as HTTP 200 carrying `robots: index, follow` — a soft 404, and an unbounded
// indexable URL space of them. Verified 2026-09-03: /companies/zzz-bogus answered 200
// while /send-money and /compare, which already set this, answered a correct 404.
// Every slug in the sitemap and seo-indexing allowlists is covered by
// generateStaticParams (the 16 curated providers), so nothing that should render starts 404ing.
export const dynamicParams = false;

export async function generateStaticParams() {
  // Retired slugs are 410'd by middleware before this route is reached; keeping
  // them out of the build means we don't ship a page nothing can ever serve.
  return providers
    .filter((p) => !GONE_COMPANY_SLUGS.has(p.slug))
    .map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, locale } = await params;
  const provider = providers.find((p) => p.slug === slug);
  if (!provider) return {};
  const review = getProviderReview(slug);
  // Only a writer authors.ts knows: an unmatched name gets no author rather
  // than someone else's page.
  const reviewAuthor = review ? getAuthorByName(review.reviewer) : undefined;
  const year = new Date().getFullYear();
  const tp = trustpilotIndex[slug];
  // Uniform meta formula across the whole /companies category, sized to
  // standard SEO limits (title ≲60 chars, description ≲160 chars). The long
  // per-provider editorial titles/descriptions were retired when the category
  // was unified on the compact profile template.
  // Ladder, not one pattern: "United Overseas Bank (UOB) Review 2026 — Cheaper
  // Options on Your Route?" came to 71 chars, so the question — the part doing
  // the CTR work — was the part search engines cut.
  // Per-page title tests (rule 18: one page at a time, so every other
  // /companies page keeps the ladder and is the held-out group). 2026-12-07:
  // Bing counts ~370 searches a week for "remitly money transfer" and showed
  // none of our pages for it; /companies/remitly sat at position 9 for
  // "remitly" alone. Judge on that query's impressions and clicks from about
  // 2027-01-04.
  const TITLE_TESTS: Record<string, string> = {
    remitly: `Remitly Money Transfer Review ${year}${tp?.score ? `: ★${tp.score.toFixed(1)},` : ":"} Fees & Rates`,
  };
  const title = review?.publishSections ? review.title : fitTitle([
    TITLE_TESTS[slug],
    `${provider.name} Review ${year}${tp?.score ? `: ★${tp.score.toFixed(1)}` : ""} — Cheaper Options on Your Route?`,
    `${provider.name} Review ${year} — Cheaper Options on Your Route?`,
    `${provider.name} Review ${year}${tp?.score ? `: ★${tp.score.toFixed(1)}` : ""} — Fees & Rates`,
    `${provider.name} Review ${year}`,
  ]);
  // Capped like every other description (Regency FX's ran to 172 characters).
  const description = seoDescription(review?.publishSections ? review.metaDescription : `${provider.name}${tp?.score ? ` rated ★${tp.score.toFixed(1)}/5` : " reviewed"}: real fees and FX markup on a $1,000 transfer — plus the apps that beat it right now for your corridor. Free, no signup.`);
  return {
    title,
    description,
    ...(!review && { robots: { index: false, follow: true } }),
    // Company reviews are English-only; noindex locale variants to avoid diluting the English page
    ...(review && locale !== "en" && { robots: { index: false, follow: true } }),
    // 2026-09-20: indexability is measured, not assumed — robotsFor()
    // consults the duplication-derived allowlist. See
    // scripts/build-indexable-routes.ts.
    robots: robotsFor(`/companies/${slug}`),
    openGraph: {
      title,
      description,
      type: "article",
      images: DEFAULT_OG_IMAGES,
    },
    alternates: getAlternates(`companies/${slug}`, locale),
    ...(reviewAuthor && {
      authors: [{ name: reviewAuthor.name, url: `/about/${reviewAuthor.slug}` }],
    }),
  };
}

// Candidate corridors for a profile's "ranks best" links — head routes across
// the main sending countries, so a UK, Australian or Canadian provider gets
// its own markets rather than US ones.
const PROVIDER_CORRIDOR_POOL: readonly string[] = [
  "usa-to-india", "usa-to-mexico", "usa-to-philippines", "usa-to-pakistan", "usa-to-nigeria",
  "uk-to-india", "uk-to-pakistan", "uk-to-france", "uk-to-nigeria", "uk-to-philippines",
  "canada-to-india", "canada-to-philippines", "australia-to-india", "australia-to-uk",
  "uae-to-india", "uae-to-pakistan", "uae-to-philippines", "germany-to-turkey", "usa-to-europe",
];

const WIDGET_ROUTES: readonly (readonly [string, string])[] = [
  ["USD", "INR"], ["USD", "MXN"], ["USD", "PHP"], ["GBP", "INR"],
  ["USD", "PKR"], ["GBP", "EUR"], ["USD", "NGN"], ["EUR", "INR"],
];

export default async function CompanyPage({ params }: Props) {
  const { slug, locale } = await params;
  setRequestLocale(locale);
  setLinkSource(`/companies/${slug}`); // Bing-only pages may link each other (link-eligibility.ts)
  const provider = providers.find((p) => p.slug === slug);
  if (!provider) notFound();

  // Only pairings whose compare page actually renders. /compare/[slug] sets
  // dynamicParams=false and allows only the editorial + sitemap slugs, so
  // "any four other providers" produced 370 links to 404s across these pages.
  const otherProviders = providers
    .filter((p) => p.slug !== slug)
    // Rendered AND Google-eligible (CLAUDE.md rule 14), before the slice.
    .filter((p) => isLinkEligible(comparePageHref(`${slug}-vs-${p.slug}`) ?? ""))
    .slice(0, 4);

  // News articles mentioning this provider — sorted newest first
  const providerNews = newsItems
    .filter((n) => n.providerSlugs?.includes(slug) && isLinkEligible(`/news/${n.slug}`))
    .sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
    // Two, not four: the same headlines listed on every provider they mention
    // were repeated text across nine profiles (2026-09-25).
    .slice(0, 2);

  const providerCorridors = PROVIDER_CORRIDOR_POOL.flatMap((corridorSlug, order) => {
    const c = getCorridor(corridorSlug);
    if (!c || !corridorPageRenders(corridorSlug) || !isLinkEligible(`/send-money/${corridorSlug}`)) return [];
    const rank = generateQuotes(c.sampleAmount, c.fromCurrency, c.toCurrency).findIndex((q) => q.providerSlug === slug);
    if (rank < 0) return [];
    return [{ rank, order, href: `/send-money/${corridorSlug}`, label: `${c.fromCountry} to ${c.toCountry}` }];
  })
    .sort((x, y) => x.rank - y.rank || x.order - y.order)
    .slice(0, 5)
    .map(({ href, label }) => ({ href, label }));

  const crossLinks = (
    <CrossLinks
      sections={[
        // This provider's own best routes, not the same five USA corridors on
        // every profile (a UK bank's page linked "USA to Pakistan"). Ranked by
        // where it places highest in our quotes; omitted below two.
        ...(providerCorridors.length >= 2 ? [{ title: `Where ${provider.name} ranks best`, links: providerCorridors }] : []),
        {
          title: "Comparisons",
          links: [
            // Gated on the allowlist, not interpolated: /alternatives/[slug]
            // sets dynamicParams = false, so a link for a provider without a
            // page is a hard 404. Only eight providers have one.
            ...(alternativesPageRenders(provider.slug)
              ? [{ href: `/alternatives/${provider.slug}`, label: `${provider.name} alternatives` }]
              : []),
            ...otherProviders.slice(0, 4).map((other) => ({
              href: comparePageHref(`${provider.slug}-vs-${other.slug}`) as string,
              label: `${provider.name} vs ${other.name}`,
            })),
          ],
        },
        // The "Guides & tools" column was removed 2026-09-24: six identical
        // links on every provider page, all already in the site footer, and
        // one of the most repeated blocks in the round-2 duplication audit.
      ]}
    />
  );

  // Every provider renders the same compact profile template — the long
  // editorial DetailedReview layout was retired when the category was
  // shortened (its content lives on in src/data/provider-reviews.ts, no
  // longer rendered; review existence still gates indexability above).
  return <DefaultReview slug={slug} provider={provider} otherProviders={otherProviders} crossLinks={crossLinks} providerNews={providerNews} />;
}

/** The featured sponsorship and its routes when `slug` is that sponsor and at least one route clears the quality bar. */
function featuredFor(slug: string) {
  const sponsorship = featuredSponsorship();
  if (!sponsorship || sponsorship.provider !== slug) return undefined;
  const routes = sponsorFeatureRoutes(sponsorship);
  return routes.some((r) => r.quote) ? { sponsorship, routes } : undefined;
}

/* ─── Compact profile template (all providers) ─── */
function DefaultReview({
  slug,
  provider,
  otherProviders,
  crossLinks,
  providerNews,
}: {
  slug: string;
  provider: (typeof providers)[number];
  otherProviders: (typeof providers)[number][];
  crossLinks: React.ReactNode;
  providerNews: (typeof newsItems)[number][];
}) {
  const tp = trustpilotIndex[slug];
  const editorial = getCompanyEditorial(provider.slug);
  const suspension = SUSPENDED_PROVIDERS.find((p) => p.slug === provider.slug && !p.until);
  const feature = featuredFor(slug);
  // The hand-written review (verdict, how we tested, who it suits,
  // alternatives) retired from the page in June for length and left on disk.
  // Restored in part 2026-09-25 for the round-2 SEO brief: it is the one text
  // on these pages written for this provider alone, where the generated
  // profile below is built from fields many providers share (a 1-3% markup,
  // a $1 minimum) and so printed the same sentences on 50 pages. The review's
  // Long sections stay hidden unless individually rewritten with sources and
  // explicitly marked publishSections; legacy fee tables remain unpublished.
  // The sidebar calculator opens on a route this provider actually quotes —
  // where it ranks first if there is one — instead of USD→INR on all 55
  // profiles, which was also the same widget text on every one of them.
  const widgetRoute =
    WIDGET_ROUTES.find(([from, to]) => generateQuotes(1000, from, to)[0]?.providerSlug === provider.slug) ??
    WIDGET_ROUTES.find(([from, to]) => generateQuotes(1000, from, to).some((q) => q.providerSlug === provider.slug)) ??
    WIDGET_ROUTES[0];
  const review = getProviderReview(provider.slug);
  const reviewAuthor = review ? getAuthorByName(review.reviewer) : undefined;
  const profile = generateProviderProfile(provider, {
    score: tp?.score ?? undefined,
    reviews: tp?.totalReviews ?? undefined,
  });
  return (
    <>
      <ScrollTracker slug={slug} contentType="review" />
      {/* Hero */}
      <div className="bg-[var(--color-surface-warm)]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 pb-8">
          <div className="ws-hero px-6 sm:px-10 py-10 md:py-12">
            <nav className="flex items-center gap-1.5 text-xs text-white/55 mb-8">
              <Link href="/" className="hover:text-white transition-colors">Home</Link>
              <span>/</span>
              <Link href="/companies" className="hover:text-white transition-colors">Companies</Link>
              <span>/</span>
              <span className="text-white/80">{provider.name}</span>
            </nav>
            <div className="flex items-start gap-5">
              <div className="w-16 h-16 md:w-[72px] md:h-[72px] rounded-2xl overflow-hidden shrink-0 shadow-[var(--shadow-md)] bg-white flex items-center justify-center">
                <Image src={provider.logo} alt={provider.name} width={72} height={72} className="object-contain p-1.5" />
              </div>
              <div>
                <h1 className="text-[clamp(1.75rem,4vw,2.5rem)] font-bold leading-[1.12] tracking-tight text-white">
                  {provider.name} <span className="font-medium text-white/55">review</span>
                </h1>
                <div className="flex items-center gap-3 mt-3">
                  <RatingBadge rating={provider.rating} label={provider.ratingLabel} size="md" />
                  <span className="text-2sm text-white/70">Est. {provider.founded}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Container className="py-8">
        {/* Named author, review date and sources — content brief §5.4 / §10-A
            step 6. A provider review is YMYL finance content; an unattributed
            one gives E-E-A-T nothing to read. */}
        <div className="mb-6">
          <PageByline
            // The content date, shared with sitemap.ts (rule 16) — not the
            // quote data, which the default cadence line describes.
            updated={companyContentDate(review, provider.slug)}
            // Round-3 brief §4.3: profiles read "By Awais Imran · Reviewed by
            // Awais Imran" — a writer reviewing his own page is not a review.
            // The reviewer is now the review's recorded fact-checker
            // (provider-reviews.ts `factChecker`; authors.ts: Ahsan fact-checks
            // provider reviews). A provider with no recorded fact-checker
            // names no reviewer, and PageByline drops one equal to the author.
            reviewerSlug={getAuthorByName(review?.factChecker ?? "")?.slug}
            {...(review?.publishSections ? { cadence: null, sourcesHref: "#company-brief", sourcesLabel: "Sources and evidence" } : {})}
          />
        </div>
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            {/* Header card */}
            <Card>
              <p className="text-md text-[var(--color-on-surface)] leading-relaxed mb-5">{review?.publishSections ? provider.description : profile.summary}</p>
              {slug === "regencyfx" && <p className="text-sm text-[var(--color-on-surface-variant)] mb-5">Partner disclosure: we earn a commission if you transfer through our links. Placement does not establish the cheapest price.</p>}
              {/* A suspended provider's review says so first and offers no Send
                  button: its service is not sending money, so the button led to
                  a maintenance page (Instarem from 2026-12-03, the reason it is
                  hidden everywhere else; SEO audit 2026-12-18). Back when its
                  SUSPENDED_PROVIDERS entry gets an `until`. */}
              {suspension && (
                <p className="text-sm font-medium text-[var(--color-on-surface)] mb-5" role="note">
                  {suspension.name} suspended its service on {formatLocalDate(suspension.since)}.{" "}
                  <Link href={suspension.report} className="underline underline-offset-2">What happened</Link>
                </p>
              )}
              {/* This page is the highest-intent surface on the site — someone
                  searching a provider by name — and until now it carried ONE
                  36px near-black button labelled "Visit", a third of the way
                  down. It is the #2 organic landing page at 6,101 impressions.
                  Now: the money colour, 44px, action wording, and full width on
                  mobile so it is not competing for a narrow row with the
                  secondary link. */}
              <div className="flex flex-col sm:flex-row gap-3">
                {!suspension && <ProviderLink
                  href={getGoUrl(provider.slug)}
                  provider={provider.slug}
                  source="company_review_hero"
                  className="inline-flex items-center justify-center font-semibold rounded-full transition-colors bg-[var(--color-success-fill)] text-white hover:opacity-90 h-12 sm:h-11 px-6 text-sm sm:text-2sm w-full sm:w-auto"
                >
                  {slug === "regencyfx" ? "Get a Regency FX quote" : `Send with ${provider.name}`}
                </ProviderLink>}
                <Link href="/send-money" className="inline-flex items-center justify-center h-12 sm:h-11 px-6 border border-[var(--color-outline)] rounded-full text-sm sm:text-2sm font-medium text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)] transition-colors w-full sm:w-auto">
                  {suspension ? "Compare providers sending now" : "Compare rates first"}
                </Link>
              </div>
            </Card>

            {/* The featured sponsor's own review carries its featured unit
                here, high on the page, for every visitor (sponsorships.ts
                `featured`, owner 2026-12-18: an enhanced profile in our
                company reviews). It is the page's one sponsored unit, so the
                card at the foot of the page gives way to it. */}
            {feature && (
              <SponsorFeature sponsorship={feature.sponsorship} surface="company-review" routes={feature.routes} showReviewLink={false} />
            )}

            {/* Key Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "Countries", value: `${provider.supportedCountries}+` },
                { label: "Currencies", value: `${provider.supportedCurrencies}+` },
                { label: "Speed", value: provider.transferSpeed },
                { label: "Fees", value: provider.feeStructure },
              ].map((stat) => (
                <StatBox key={stat.label} label={stat.label} value={stat.value} />
              ))}
            </div>

            {/* Overview — ~300-500 word data-driven profile, kept current from
                the provider's maintained fields (fees, markup, speed, coverage).
                Reviewed providers show the editor's verdict instead: the facts
                the profile restates are in the Transfer Details card below. */}
            {review ? (
              <Card>
                <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">
                  Our verdict on {provider.name}
                </h2>
                {/* HTML, like the editorial fields below: six verdicts link the
                    providers they compare, and as a text child the reader saw
                    `<a href="/companies/wise">Wise</a>` (SEO audit 2026-12-18).
                    renderDataTokens() ends with gateBodyLinks() (rule 14). */}
                <p
                  className="text-md text-[var(--color-on-surface-variant)] leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: renderDataTokens(review.editorVerdict) }}
                />
                <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mt-5 mb-2">{review.methodologyLabel ?? `How we tested ${provider.name}`}</h3>
                <p className="text-md text-[var(--color-on-surface-variant)] leading-relaxed">{review.howWeTested}</p>
              </Card>
            ) : !editorial ? (
            <Card>
              <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">
                {provider.name} overview
              </h2>
              <div className="space-y-4">
                {profile.paragraphs.map((para, i) => (
                  <p key={i} className="text-md text-[var(--color-on-surface-variant)] leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            </Card>
            ) : null}

            {/* Hand-written editorial — content brief §4. provider-profile.ts
                already argued against solving this with more generation ("more
                skeletons filled from the same fields is the same scaled-content
                signal in a different costume"), and measurement agreed, so the
                unique material on these pages is written per provider and
                carries the longitudinal record no competitor publishes. */}
            {editorial && (
              <>
                <Card>
                  <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">
                    Is {provider.name} the right choice?
                  </h2>
                  <p
                    className="text-md text-[var(--color-on-surface-variant)] leading-relaxed mb-5"
                    dangerouslySetInnerHTML={{ __html: renderDataTokens(editorial.theVerdict) }}
                  />
                  <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mb-2">
                    What we measured over the last 91 days
                  </h3>
                  <p
                    className="text-md text-[var(--color-on-surface-variant)] leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: renderDataTokens(editorial.measuredRecord) }}
                  />
                </Card>

                <div className="grid md:grid-cols-2 gap-4">
                  {[editorial.whereItWins, editorial.whereItLoses].map((sec) => (
                    <Card key={sec.heading}>
                      <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mb-3">{sec.heading}</h3>
                      <p
                        className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: renderDataTokens(sec.body) }}
                      />
                    </Card>
                  ))}
                </div>

                <Card>
                  <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-3">
                    Before you send with {provider.name}
                  </h2>
                  <p
                    className="text-md text-[var(--color-on-surface-variant)] leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: renderDataTokens(editorial.watchOut) }}
                  />
                  {editorial.namedCorridors && (
                    <p
                      className="text-2sm text-[var(--color-on-surface-variant)] leading-relaxed mt-4 pt-4 border-t border-[var(--color-outline)]"
                      dangerouslySetInnerHTML={{ __html: renderDataTokens(editorial.namedCorridors) }}
                    />
                  )}
                </Card>

                {editorial.questions && editorial.questions.length > 0 && (
                  <Card>
                    {/* Names its provider (rule 4); only providers with written questions carry it. */}
                    <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">
                      {provider.name}: questions answered from our quotes
                    </h2>
                    <div className="space-y-5">
                      {editorial.questions.map((item) => (
                        <div key={item.q}>
                          <h3 className="text-md font-semibold text-[var(--color-on-surface)] mb-1">{item.q}</h3>
                          <p
                            className="text-md text-[var(--color-on-surface-variant)] leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: renderDataTokens(item.a) }}
                          />
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
              </>
            )}

            {review?.publishSections && (
              <article aria-label={`${provider.name} source-backed review`} className="space-y-8 min-w-0">
                <nav aria-label="In this review" className="flex flex-wrap gap-x-5 gap-y-3 text-sm underline underline-offset-4">
                  <a href="#overview">The story</a><a href="#exchange-rates">Property calculator</a><a href="#safety">Payment partners</a><a href="#company-brief">Sources</a>
                </nav>
                {review.sections.map((section) => (
                  <Card key={section.id} id={section.id} className="scroll-mt-24">
                    <h2 className="text-xl font-semibold tracking-tight mb-4">{section.heading}</h2>
                    <div className="prose-content" dangerouslySetInnerHTML={{ __html: renderDataTokens(section.content) }} />
                    {slug === "regencyfx" && section.id === "exchange-rates" && <PropertyTransferIllustration />}
                  </Card>
                ))}
              </article>
            )}

            {review && review.whoShouldUse.length > 0 && (
              <div className="grid md:grid-cols-2 gap-4">
                {review.whoShouldUse.map((group) => (
                  <Card key={group.heading}>
                    <h2 className="text-sm font-semibold text-[var(--color-on-surface)] mb-3">{group.heading}</h2>
                    <ul className="space-y-2 list-disc pl-5 text-md text-[var(--color-on-surface-variant)] leading-relaxed">
                      {group.items.map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  </Card>
                ))}
              </div>
            )}

            {review && review.alternatives.length > 0 && (
              <Card>
                <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-3">
                  When to look past {provider.name}
                </h2>
                <ul className="space-y-2 text-md text-[var(--color-on-surface-variant)] leading-relaxed">
                  {review.alternatives.map((alt) => {
                    const name = providers.find((p) => p.slug === alt.slug)?.name ?? alt.slug;
                    return (
                      <li key={alt.slug}>
                        {/* Linked only where the page renders — see route-map. */}
                        {companyPageRenders(alt.slug)
                          ? <Link href={`/companies/${alt.slug}`} className="font-medium text-[var(--color-primary)] hover:underline">{name}</Link>
                          : <strong className="font-medium text-[var(--color-on-surface)]">{name}</strong>}
                        {": "}{alt.reason}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}

            {/* Pros and Cons */}
            <div className="grid md:grid-cols-2 gap-4">
              <ProsConsList type="pros" items={provider.pros} />
              <ProsConsList type="cons" items={provider.cons} />
            </div>

            {/* Features */}
            <Card>
              <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">{provider.name} features</h2>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {provider.features.map((feature) => (
                  <div key={feature} className="flex items-center gap-2.5 text-sm bg-[var(--color-surface-dim)] rounded-xl p-3">
                    <svg className="w-4 h-4 text-[var(--color-primary)] shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span className="text-[var(--color-on-surface)]">{feature}</span>
                  </div>
                ))}
              </div>
            </Card>

            {/* Details */}
            <Card>
              <h2 className="text-base font-semibold text-[var(--color-on-surface)] mb-4">{provider.name} transfer details</h2>
              <div className="divide-y divide-[var(--color-outline)]">
                {[
                  { label: "Headquarters", value: provider.headquarters },
                  { label: "Regulated", value: provider.regulationNote ?? (provider.regulated ? "Yes" : "No") },
                  { label: "Regulators", value: provider.regulators.join(", ") },
                  { label: "Min Transfer", value: provider.minTransfer == null ? "Confirm with provider" : `$${provider.minTransfer}` },
                  { label: "Max Transfer", value: provider.maxTransfer ? `$${provider.maxTransfer.toLocaleString()}` : "No limit" },
                  { label: "Payment Methods", value: provider.paymentMethods.join(", ") },
                  { label: "Delivery Methods", value: provider.deliveryMethods.join(", ") },
                  { label: "Exchange Rate Markup", value: provider.exchangeRateMarkup },
                ].map((row) => (
                  <div key={row.label} className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1 sm:gap-4 py-3 text-sm">
                    <span className="text-[var(--color-on-surface-variant)] shrink-0">{row.label}</span>
                    <span className="font-medium text-[var(--color-on-surface)] sm:text-right sm:max-w-[60%] break-words">{row.value}</span>
                  </div>
                ))}
              </div>
              {/* These rows are the provider's own published terms, held in
                  providers.ts by hand. Nothing in the pipeline can check them:
                  a field census over all 19,787 scraped quote rows found an
                  observed deliveryMethod on 3.3% and paymentMethod on 3.4%,
                  from four sources, in inconsistent casing. So the site cannot
                  confirm or contradict "Cash Pickup, Mobile Money" for any
                  provider, and presenting them unattributed made them look
                  measured. Say whose figures they are instead. Cost IS measured
                  and is stated separately in the comparison. */}
              <p className="mt-4 text-xs text-[var(--color-on-surface-variant)] leading-relaxed">
                {/* Name every few words: the fixed tail of this line was the
                    same fifteen words on every profile. */}
                Published by {provider.name}. Not measured by us; {provider.name}&rsquo;s limits
                and methods vary by country.
              </p>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            <Card className="lg:sticky lg:top-20">
              <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mb-4">Compare {provider.name}</h3>
              <ComparisonWidget compact defaultFrom={widgetRoute[0]} defaultTo={widgetRoute[1]} />
            </Card>
            {otherProviders.length > 0 && <Card>
              <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mb-3">{provider.name} head-to-heads</h3>
              <div className="space-y-2">
                {otherProviders.map((other) => (
                  <Link
                    key={other.slug}
                    href={comparePageHref(`${provider.slug}-vs-${other.slug}`) as string}
                    className="flex items-center justify-between p-3 bg-[var(--color-surface-dim)] rounded-xl hover:bg-[var(--color-primary-surface)] transition-colors group"
                  >
                    <span className="text-2sm font-medium text-[var(--color-on-surface)] group-hover:text-[var(--color-primary)]">
                      {provider.name} vs {other.name}
                    </span>
                    <span className="text-xs text-[var(--color-primary)]">→</span>
                  </Link>
                ))}
              </div>
            </Card>}
            {providerNews.length > 0 && (
              <Card>
                <h3 className="text-sm font-semibold text-[var(--color-on-surface)] mb-3">
                  Latest on {provider.name}
                </h3>
                <ul className="space-y-3">
                  {providerNews.map((n) => (
                    <li key={n.slug}>
                      <Link href={`/news/${n.slug}`} className="block group">
                        <p className="text-2sm font-medium text-[var(--color-on-surface)] group-hover:text-[var(--color-primary)] leading-snug">
                          {n.title}
                        </p>
                        <time
                          className="text-2xs text-[var(--color-on-surface-variant)] mt-1 block"
                          dateTime={n.publishedAt}
                        >
                          {formatLocalDate(n.publishedAt, { month: "short", day: "numeric", year: "numeric" })}
                        </time>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link
                  href="/news"
                  className="text-2xs text-[var(--color-primary)] hover:underline mt-3 block"
                >
                  All news →
                </Link>
              </Card>
            )}
          </div>
        </div>
      </Container>

      {/* Closing CTA. A reader who has finished the review has done the
          research this page exists for, and until now the only way to act was
          to scroll back a third of the page to the hero button. No sticky bar
          here: StickyBestCTA needs a corridor's quote data (receive amount,
          currencies) and a provider page has none — inventing a corridor to
          satisfy it would put a number on screen we did not measure for this
          reader. */}
      {!suspension && <Container className="pb-4">
        <div className="rounded-2xl border border-[var(--color-success-dark)] bg-[var(--color-success-surface)] px-5 py-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
          <div className="flex-1 min-w-0">
            <p className="text-md sm:text-lg font-semibold text-[var(--color-on-surface)]">
              Ready to send with {provider.name}?
            </p>
            <p className="text-2sm text-[var(--color-on-surface-variant)] mt-1">
              Price {provider.name} on your own route first.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <ProviderLink
              href={getGoUrl(provider.slug)}
              provider={provider.slug}
              source="company_review_footer"
              className="inline-flex items-center justify-center h-12 sm:h-11 px-6 rounded-full bg-[var(--color-success-fill)] text-white text-sm font-semibold hover:opacity-90 transition-colors whitespace-nowrap"
            >
              Send with {provider.name}
            </ProviderLink>
            <Link
              href="/send-money"
              className="inline-flex items-center justify-center h-12 sm:h-11 px-6 rounded-full border border-[var(--color-outline)] text-sm font-medium text-[var(--color-on-surface)] hover:bg-[var(--color-surface)] transition-colors whitespace-nowrap"
            >
              Compare first
            </Link>
          </div>
        </div>
      </Container>}

      {/* Paid partner spotlight. Missed by the Sep 18 rollout, which covered
          guides and corridors only. Suppressed on TapTap's own review, where a
          paid card beside our editorial verdict on the same provider would
          read as the review being bought. No corridor is in scope here, so the
          no-quote variant renders: site-wide measured facts, no numbers. */}
      {/* A provider sponsoring us (src/data/sponsorships.ts, `ownPages`)
          carries its own card here for the term it paid for, labelled
          Sponsored and saying what we earn, in place of TapTap's: two
          competing paid cards stacked on one provider's page read as clutter
          (owner, 2026-12-17). TapTap's company-review spotlight drew 18 views
          and 3 clicks in 90 days across all 16 reviews. */}
      {feature ? null : activeSponsorship(slug)?.ownPages ? (
        <SponsorCard sponsorship={activeSponsorship(slug)!} surface="company-review" variant="section" showReviewLink={false} />
      ) : slug !== "taptap-send" && (
        <SponsorGeoSwap surface={`company-review:${slug}`} variant="section">
          <PartnerFeatureBlock source="taptap_spotlight:company-review" variant="section" />
        </SponsorGeoSwap>
      )}

      {crossLinks}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "FinancialService",
        // Stable @id so /compare/[slug] can reference this node instead of
        // re-declaring the provider. That page already points at this exact
        // id; without it declared here the reference resolved to nothing and
        // both pages shipped full duplicate entities.
        "@id": `https://sendmoneycompare.com/companies/${slug}#financialservice`,
        name: provider.name, description: provider.description, url: publishedProviderWebsite(provider.slug, provider.website, "structured_data"),
        // Trustpilot ratings remain attributed in the visible review. Google's
        // review-snippet guidelines exclude ratings sourced from other sites.
        ...(postalAddress(provider.headquarters) && { address: postalAddress(provider.headquarters) }),
      }) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://sendmoneycompare.com" },
          { "@type": "ListItem", position: 2, name: "Companies", item: "https://sendmoneycompare.com/companies" },
          { "@type": "ListItem", position: 3, name: provider.name, item: `https://sendmoneycompare.com/companies/${slug}` },
        ],
      }) }} />
      {review && reviewAuthor && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org", "@type": "Review",
        "author": {
          "@type": "Person",
          "@id": `https://sendmoneycompare.com/about/${reviewAuthor.slug}#person`,
          "name": reviewAuthor.name,
          "url": `https://sendmoneycompare.com/about/${reviewAuthor.slug}`,
          "jobTitle": reviewAuthor.role,
        },
        "datePublished": review.publishedAt,
        // The byline's "Updated" date (rule 16), not the review file's own
        // updatedAt, which a profile page does not print.
        "dateModified": companyContentDate(review, provider.slug),
        "itemReviewed": {
          "@id": `https://sendmoneycompare.com/companies/${slug}#financialservice`,
        },
      }) }} />}
    </>
  );
}
