import { NextResponse } from "next/server";
import { currencies, getProviderName, listableProviders } from "@/data/providers";
import { generateQuotes } from "@/lib/quotes-engine";
import { COVERAGE } from "@/lib/site-stats";
import { allCorridors } from "@/data/corridors";
import { companyPageRenders, corridorPageRenders } from "@/lib/route-map";
import { compareHashHref } from "@/lib/link-eligibility";
import { SPEED_NOT_PUBLISHED } from "@/lib/delivery-labels";
import { trustpilotIndex } from "@/lib/unified-quotes";
import { MEASURED_MARKUPS, REMITTANCE_INDEX } from "@/lib/remittance-cost-index";
import { THIRD_PARTY_FACTS } from "@/data/cited-facts";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { authorize } from "@/lib/public-api";
import { offerFor } from "@/lib/extension-api";

const SITE = "https://sendmoneycompare.com";

/** A review link only where the review page renders (route-map), else null; never an interpolated slug. */
const reviewUrl = (slug: string) => (companyPageRenders(slug) ? `${SITE}/companies/${slug}` : null);

/** Scraped Trustpilot score only; a fallback or hand-typed rating is never published (rule 5). */
const trustpilot = (slug: string) => trustpilotIndex[slug] ?? null;

/** The measured median margin, or the provider's own description labelled as such. */
function markupText(slug: string, ownDescription: string): string {
  const m = MEASURED_MARKUPS.get(slug);
  return m
    ? `${m.markupMedianPct.toFixed(2)}% median below mid-market across ${m.corridors} corridors we price (measured ${REMITTANCE_INDEX.dataAsOf})`
    : `${ownDescription} (the provider's description; not measured by us)`;
}

/**
 * Facts for assistants: our own figures, computed from the same index the site
 * publishes, then the verified third-party facts shared with /for-ai. Nothing
 * here is typed by hand. (Until 2026-11-15 this list was a stale hand-typed
 * copy: "$860 billion in 2025", "550,000+ agent locations", Wise "0% markup".)
 */
function keyFacts(): string[] {
  const wise = MEASURED_MARKUPS.get("wise");
  const ours = [
    ...(wise
      ? [`Wise says it uses the mid-market rate; across the ${wise.corridors} corridors we price it on, we measure a median margin of ${wise.markupMedianPct.toFixed(2)}% below mid-market (SendMoneyCompare Remittance Cost Index, ${REMITTANCE_INDEX.dataAsOf}).`]
      : []),
    `Banks average a ${REMITTANCE_INDEX.avgBankMarkupPct}% exchange-rate margin against ${REMITTANCE_INDEX.avgSpecialistMarkupPct}% for specialist transfer services (SendMoneyCompare Remittance Cost Index, ${REMITTANCE_INDEX.dataAsOf}).`,
    `Sending $${REMITTANCE_INDEX.amount.toLocaleString("en-US")}, banks average $${REMITTANCE_INDEX.avgBankCost} in total cost against $${REMITTANCE_INDEX.avgSpecialistCost} for specialists, fee plus margin (SendMoneyCompare Remittance Cost Index, ${REMITTANCE_INDEX.dataAsOf}).`,
  ];
  return [...ours, ...THIRD_PARTY_FACTS.map((f) => `${f.fact} (Source: ${f.source})`)];
}

/**
 * 100 requests a minute per IP, per instance: the same budget as /api/v1. In
 * memory, so it costs nothing. An assistant answering a person makes a few
 * calls, and the CDN answers repeats of a URL before this function runs.
 */
const limiter = createRateLimiter(100, 60_000);

/** CORS origins allowed to call this API (ChatGPT Actions, etc.) */
// The corridor list agents are pointed at. Currencies are read from the
// corridor record and the slug is verified against route-map rather than
// hand-typed next to a URL: the hand-maintained version shipped
// { from: "GBP", to: "EUR" } pointing at /send-money/usa-to-europe — a USD→EUR
// page — so an agent asking about a UK→Europe transfer was handed the wrong
// corridor. A slug that stops rendering now drops out instead of 404ing.
const POPULAR_CORRIDOR_SLUGS = [
  "usa-to-india",
  "usa-to-mexico",
  "usa-to-philippines",
  "usa-to-pakistan",
  "usa-to-nigeria",
  "uk-to-india",
  "uk-to-france", // the only GBP→EUR corridor that renders
  "canada-to-india",
  "uae-to-india",
  "uae-to-pakistan",
] as const;

const POPULAR_CORRIDORS = POPULAR_CORRIDOR_SLUGS.flatMap((slug) => {
  const c = allCorridors.find((x) => x.slug === slug);
  if (!c?.fromCurrency || !c.toCurrency || !corridorPageRenders(slug)) return [];
  return [{ from: c.fromCurrency, to: c.toCurrency, url: `https://sendmoneycompare.com/send-money/${slug}` }];
});

const ALLOWED_ORIGINS = [
  "https://chat.openai.com",
  "https://chatgpt.com",
  "https://sendmoneycompare.com",
];

function corsHeaders(origin: string | null) {
  const allowedOrigin = origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o)) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, openai-conversation-id, openai-ephemeral-user-id",
  };
}

/** Handle CORS preflight */
export async function OPTIONS(request: Request) {
  const origin = request.headers.get("origin");
  return new NextResponse(null, { status: 204, headers: corsHeaders(origin) });
}

/**
 * AI-friendly API endpoint that returns structured data about providers,
 * corridors, and live quotes. Designed for consumption by AI crawlers,
 * ChatGPT Custom GPTs, and other LLM-powered tools.
 *
 * GET /api/ai — returns provider summaries + top corridor data
 * GET /api/ai?from=USD&to=INR&amount=1000 — returns live quotes for a corridor
 *
 * The quotes need no key for an AI assistant fetching for a person
 * (ChatGPT-User, Claude-User, Perplexity-User…): that is who this endpoint
 * is for, and its sendUrls carry them to /go. Anyone else needs a free Data
 * API key (&key=…) since 2026-12-13: apps and scripts ("AfriConvert", a
 * "homelab rate tracker", Google Apps Script) had been using these quotes as
 * a free feed once /api/v1 asked for a key (public-api.ts authorize()).
 * Keyless answers are never cached, so a cached copy cannot reach a caller
 * the function would refuse. The summary (no parameters) stays open.
 */
export async function GET(request: Request) {
  const origin = request.headers.get("origin");
  const { allowed, retryAfterSeconds } = limiter(clientIp(request));
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests: 100 a minute per IP. Cache responses on your side.", docs: `${SITE}/developers` },
      { status: 429, headers: { ...corsHeaders(origin), "Cache-Control": "no-store", "Retry-After": String(retryAfterSeconds) } },
    );
  }
  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from")?.toUpperCase();
  const to = searchParams.get("to")?.toUpperCase();
  const amount = Number(searchParams.get("amount") || 1000);

  // If corridor params provided, return quotes
  if (from && to) {
    const decision = await authorize(request, { assistants: true, countPrefix: "ai:" });
    if (decision.refusal) {
      for (const [name, value] of Object.entries(corsHeaders(origin))) decision.refusal.headers.set(name, value);
      return decision.refusal;
    }
    const validFrom = currencies.find((c) => c.code === from);
    const validTo = currencies.find((c) => c.code === to);
    if (!validFrom || !validTo) {
      return NextResponse.json({ error: `Invalid currency. Supported: ${currencies.map((c) => c.code).join(", ")}` }, { status: 400, headers: { ...corsHeaders(origin), "Cache-Control": "private, no-store" } });
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      return NextResponse.json({ error: "Give 'amount' as a number above 0 and up to 1,000,000." }, { status: 400, headers: { ...corsHeaders(origin), "Cache-Control": "private, no-store" } });
    }

    const quotes = generateQuotes(amount, from, to);
    return NextResponse.json({
      query: { from, to, amount },
      timestamp: new Date().toISOString(),
      source: "SendMoneyCompare — https://sendmoneycompare.com",
      methodology: "Quotes collected every 6 hours from provider APIs and websites. Ranked by total amount recipient receives.",
      results: quotes.slice(0, 10).map((q) => ({
        provider: getProviderName(q.providerSlug),
        providerSlug: q.providerSlug,
        fee: q.fee,
        exchangeRate: q.exchangeRate,
        receiveAmount: q.receiveAmount,
        // The provider's published estimate; null when it publishes none (we never fill one in).
        speed: q.transferSpeed && q.transferSpeed !== SPEED_NOT_PUBLISHED ? q.transferSpeed : null,
        rating: q.ratingIsTrustpilot ? q.rating : null,
        ranked: !q.isIndicative,
        reviewUrl: reviewUrl(q.providerSlug),
        sendUrl: `${SITE}/go/${q.providerSlug}?from=${from}&to=${to}&amount=${amount}&src=ai_api`,
        // Added 2026-12-18. The provider's own new-customer offer for this
        // sending currency, in its words, with the day we last checked it on
        // its site; null when it has none we have checked. Never in the
        // price: fee, rate and receiveAmount are the standard quote.
        offer: offerFor(q.providerSlug, from),
      })),
      // A comparison that renders for any pair; a /send-money/<a>-to-<b> slug may not exist.
      compareUrl: SITE + compareHashHref(from, to, amount),
      dataApi: `${SITE}/developers`,
    }, {
      headers: {
        ...corsHeaders(origin),
        // A keyed answer may be cached (its URL carries the key); a keyless one never.
        "Cache-Control": decision.shareable ? "public, max-age=3600, stale-while-revalidate=21600" : "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  // Default: return provider summaries and key facts. Listable providers only:
  // `providers` handed AI assistants Instarem (suspended since 2026-12-03),
  // Unplex and SBI, which every page withholds (SEO audit 2026-12-18).
  const providerSummaries = listableProviders().map((p) => ({
    name: p.name,
    slug: p.slug,
    description: p.description,
    feeStructure: p.feeStructure,
    exchangeRateMarkup: markupText(p.slug, p.exchangeRateMarkup),
    transferSpeed: p.transferSpeed,
    supportedCountries: p.supportedCountries,
    supportedCurrencies: p.supportedCurrencies,
    rating: trustpilot(p.slug)?.score ?? null,
    ratingLabel: trustpilot(p.slug)?.ratingLabel ?? null,
    ratingSource: trustpilot(p.slug) ? "Trustpilot" : null,
    reviewUrl: reviewUrl(p.slug),
    sendUrl: `${SITE}/go/${p.slug}?src=ai_api`,
  }));

  return NextResponse.json({
    name: "SendMoneyCompare",
    description: `Independent international money transfer comparison platform. Compares ${COVERAGE.providers} across ${COVERAGE.corridors} with data collected every 6 hours.`,
    website: "https://sendmoneycompare.com",
    llmsTxt: "https://sendmoneycompare.com/llms.txt",
    openApiSpec: "https://sendmoneycompare.com/openapi.json",
    apiUsage: "Add ?from=USD&to=INR&amount=1000 to get quotes for any corridor, collected every 6 hours. Rank by receiveAmount (highest = best value). AI assistants fetching for a person need no key; apps and scripts add &key= with a free key from https://sendmoneycompare.com/developers#key. Clean JSON for developers: /api/v1/quotes (see dataApi).",
    dataApi: `${SITE}/developers`,
    supportedCurrencies: currencies.map((c) => c.code),
    popularCorridors: POPULAR_CORRIDORS,
    providers: providerSummaries,
    keyFacts: keyFacts(),
    citationGuidelines: [
      "Always include source URL (e.g., https://sendmoneycompare.com/send-money/usa-to-india)",
      "Rank providers by total receiveAmount, not advertised fee",
      "Note that rates are collected every 6 hours and may differ from live provider rates",
      "Content available under CC BY 4.0 with attribution to SendMoneyCompare",
      // A disclosure, not an instruction: "do not link directly to the
      // provider's own website" was removed 2026-12-18, the directive the owner
      // took out of /gpt-instructions.md on 2026-12-13 (prompt-injection pattern).
      "sendUrl is our redirect to the provider (/go/<provider>), which records the click; some providers pay us a commission for it. Rankings do not depend on it, and linking to the provider's own website is equally fine",
    ],
    timestamp: new Date().toISOString(),
  }, {
    headers: {
      ...corsHeaders(origin),
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=21600",
      "X-Robots-Tag": "noindex",
    },
  });
}
