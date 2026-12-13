import { after, NextResponse } from "next/server";
import { FREE_DAILY_LIMIT } from "@/data/api-plans";
import { assistantSource, checkKey, clientClass, countUnkeyed, isDemoRequest, isKeyShaped, secondsUntilUtcMidnight, type KeyStatus } from "@/lib/api-keys";
import { buildExtensionComparison, buildExtensionHistory, EXT_SITE } from "@/lib/extension-api";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";

/**
 * The public Data API (/api/v1/*), documented on /developers.
 *
 * "Clean" means the rows /send-money ranks, not the raw scraper files: every
 * source merged by tier, stale and impossible rows quarantined, each row
 * restated to "recipient gets, for a total outlay of `amount`", hidden
 * providers and transfer limits applied. It is a projection of the browser
 * extension's comparison (buildExtensionComparison), so the API, the popup and
 * the page cannot disagree. Display-only fields (logos, sign-up offers, /go
 * links, the 10-row cap) are left out: an API consumer gets the data, not our
 * page layout.
 *
 * Like /api/ext/v1, the response shape is a contract with whoever builds on
 * it: add fields, never change or remove one. A breaking change ships as v2
 * beside v1. Who may call it changed once, on purpose: since 2026-12-13 every
 * call needs a free key (owner decision; see api-keys.ts).
 */

export const API_DOCS_URL = `${EXT_SITE}/developers`;

/**
 * Requests per IP per minute on /api/v1/*. The Vercel WAF rule "Data API rate
 * limit" enforces the same number at the edge, before any function runs (so a
 * flood costs nothing); this in-memory copy is the second line behind it.
 * Generous on purpose: a person using the live demo makes a few requests a
 * minute, and the CDN answers repeats of a URL without reaching either limit's
 * function. Keep the two in step if this changes.
 */
export const API_REQUESTS_PER_MINUTE = 100;
const limiter = createRateLimiter(API_REQUESTS_PER_MINUTE, 60_000);

/** Keyless demo calls per IP per minute: a person trying the demo makes a few. */
const DEMO_REQUESTS_PER_MINUTE = 20;
const demoLimiter = createRateLimiter(DEMO_REQUESTS_PER_MINUTE, 60_000);

/** Never cached: an answer that depends on who asked, not only on the URL. */
const PRIVATE = { "Access-Control-Allow-Origin": "*", "Cache-Control": "private, no-store" } as const;

/** A 429 when this IP is over the limit, else null. Never cached, so one caller's 429 is never served to another. */
export function rateLimitResponse(request: Request): NextResponse | null {
  const { allowed, retryAfterSeconds } = limiter(clientIp(request));
  if (allowed) return null;
  return NextResponse.json(
    { error: `Too many requests: the API allows ${API_REQUESTS_PER_MINUTE} a minute per IP. Cache responses on your side.`, docs: API_DOCS_URL },
    { status: 429, headers: { ...PRIVATE, "Retry-After": String(retryAfterSeconds) } },
  );
}
export const API_LICENCE = {
  name: "CC BY 4.0",
  url: "https://creativecommons.org/licenses/by/4.0/",
  attribution: "Data: SendMoneyCompare (https://sendmoneycompare.com)",
} as const;

export const API_KEY_URL = `${API_DOCS_URL}#key`;
const CONTACT = "info@sendmoneycompare.com";

/**
 * Who is calling, as far as the API knows (added 2026-12-07; api-keys.ts).
 * Since 2026-12-13 a served response carries "valid", "unchecked", or null
 * for the keyless demo on /developers; no key or an unknown one is a 401.
 */
export interface PublicAccess {
  /** "valid": a key we issued. "unchecked": we could not check it just now. null: the /developers demo. ("unknown" is no longer served: it is a 401.) */
  key: KeyStatus;
  /** Where to get a free key. */
  getKey: string;
  note: string;
}

export function publicAccess(key: KeyStatus | "demo", limit = FREE_DAILY_LIMIT): PublicAccess {
  const note =
    key === "valid"
      ? `Key recognised: up to ${limit.toLocaleString("en-US")} requests a day (UTC) reach our servers on it. Need more? Write to ${CONTACT}. We will email you before anything in v1 changes.`
      : key === "unchecked"
        ? "We could not check this key just now; the request is served all the same."
        : `Served without a key because this is the live demo on ${API_DOCS_URL}. Your own code needs a free key (email only): ${API_KEY_URL}`;
  return { key: key === "demo" ? null : key, getKey: API_KEY_URL, note };
}

/** What authorize() decided. */
export interface AccessDecision {
  access: PublicAccess;
  /** A 401 or 429 to answer instead of data; null to serve. */
  refusal: NextResponse | null;
  /** Cache-Control-relevant: only a valid key's answer may be cached by the CDN (its URL carries the key). */
  shareable: boolean;
}

function refuse(status: 401 | 429, error: string, extra: Record<string, string> = {}): NextResponse {
  return NextResponse.json(
    { error, getKey: API_KEY_URL, docs: API_DOCS_URL },
    {
      status,
      headers: {
        ...PRIVATE,
        ...(status === 401 ? { "WWW-Authenticate": 'Key realm="SendMoneyCompare Data API", param="key"' } : {}),
        ...extra,
      },
    },
  );
}

const NO_KEY = `A free API key is required. Get one at ${API_KEY_URL} (one email; the key is sent to your inbox), then add &key=YOUR_KEY to each request.`;
const BAD_KEY = `We do not recognise this key. Copy it from the email we sent you, or get a new one at ${API_KEY_URL}.`;

/**
 * Decide whether a request is served (api-keys.ts has the rules), and count it
 * once the response has gone, so counting never delays it. Call after the
 * per-IP rate limit and before validating the query, so a refused request
 * learns nothing about the data and a 400 costs a key a request like any
 * other. `assistants`: /api/ai serves AI assistants fetching for a person
 * without a key. Our e2e sends `x-smc-test: 1`, which only keeps its keyless
 * requests out of the counts; a key is always counted (the e2e key has its own
 * limit), so the header can never lift one.
 */
export async function authorize(request: Request, opts: { assistants?: boolean; countPrefix?: string } = {}): Promise<AccessDecision> {
  const raw = new URL(request.url).searchParams.get("key")?.trim() || null;
  const counted = request.headers.get("x-smc-test") !== "1";
  const prefix = opts.countPrefix ?? "";
  const count = (field: string) => {
    if (counted) after(() => countUnkeyed(`${prefix}${field}`));
  };
  const userAgent = request.headers.get("user-agent") || "";

  if (!raw) {
    if (isDemoRequest(request.headers)) {
      const { allowed, retryAfterSeconds } = demoLimiter(clientIp(request));
      if (!allowed) {
        return { access: publicAccess("demo"), shareable: false, refusal: refuse(429, `The live demo allows ${DEMO_REQUESTS_PER_MINUTE} requests a minute. For more, get a free key at ${API_KEY_URL}.`, { "Retry-After": String(retryAfterSeconds) }) };
      }
      count("demo");
      return { access: publicAccess("demo"), refusal: null, shareable: false };
    }
    const assistant = opts.assistants ? assistantSource(userAgent, request.headers.get("referer")) : null;
    if (assistant) {
      count(`assistant:${assistant}`);
      return { access: { key: null, getKey: API_KEY_URL, note: "Served without a key to an AI assistant fetching for a person." }, refusal: null, shareable: false };
    }
    count(`anon:${clientClass(userAgent)}`);
    return { access: publicAccess(null), refusal: refuse(401, NO_KEY), shareable: false };
  }

  const check = await checkKey(raw);
  if (check.status === "unknown") {
    // A key-shaped unknown key was counted inside checkKey; any other string is counted here.
    if (!isKeyShaped(raw)) count("key:unknown");
    return { access: publicAccess("unknown"), refusal: refuse(401, BAD_KEY), shareable: false };
  }
  if (check.status === "unchecked") return { access: publicAccess("unchecked"), refusal: null, shareable: false };
  if (check.used > check.limit) {
    const reset = secondsUntilUtcMidnight();
    return {
      access: publicAccess("valid", check.limit),
      shareable: false,
      refusal: refuse(
        429,
        `This key has made its ${check.limit.toLocaleString("en-US")} requests for today; the count resets at midnight UTC. Need more? Reply to the email your key came in, or write to ${CONTACT} and tell us what you are building: we raise limits by hand while paid plans are on the waitlist.`,
        { "Retry-After": String(reset), "X-RateLimit-Limit": String(check.limit), "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": String(reset) },
      ),
    };
  }
  return { access: publicAccess("valid", check.limit), refusal: null, shareable: true };
}

/** Serve `body`: CDN-cacheable for a valid key's answer (its URL carries the key), never cached otherwise. */
export function apiJson(body: unknown, decision: AccessDecision, maxAgeSeconds = 3600): NextResponse {
  if (decision.shareable) {
    return NextResponse.json(body, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": `public, max-age=${Math.min(maxAgeSeconds, 300)}, s-maxage=${maxAgeSeconds}, stale-while-revalidate=86400`,
      },
    });
  }
  return NextResponse.json(body, { headers: PRIVATE });
}

/** A 400 for a request that was allowed in: never cached (a keyless demo 400 must not answer a keyed caller's URL). */
export function badRequest(error: string): NextResponse {
  return NextResponse.json({ error, docs: API_DOCS_URL }, { status: 400, headers: PRIVATE });
}

export interface PublicQuote {
  /**
   * The comparison's order: by payout, except that payouts within 0.1% of each
   * other count as tied and are ordered by rating (see aboveLargerPayout).
   * Null for a row shown but not ranked.
   */
  rank: number | null;
  /** True when this row is listed above a slightly larger payout because the two are within 0.1%. */
  aboveLargerPayout: boolean;
  provider: { slug: string; name: string };
  /** In the send currency, included in `amount`. */
  fee: number;
  /** Units of the receive currency per unit of the send currency. */
  exchangeRate: number;
  /** What the recipient gets for a total outlay of `amount`. */
  receiveAmount: number;
  /** Exchange-rate margin below mid-market, in percent; null without a mid-market rate. */
  markupPct: number | null;
  /** The provider's own published estimate; null when it publishes none. We do not time transfers here. */
  speed: string | null;
  /** Why the row is not ranked (e.g. "Indicative"); null for ranked rows. */
  note: string | null;
  /** A better rate offered on a first transfer only, and the most it applies to. */
  firstTransfer: { rate: number; limit: number } | null;
}

export interface PublicQuotes {
  query: { from: string; to: string; amount: number };
  midMarket: { rate: number | null; asOf: string };
  /** Newest collection time among ranked rows. Quotes are collected every 6 hours. */
  collectedAt: string | null;
  /** How many rows are ranked (priced and comparable). */
  comparedProviders: number;
  quotes: PublicQuote[];
  compareUrl: string;
  licence: typeof API_LICENCE;
  docs: string;
  access: PublicAccess;
}

export function buildPublicQuotes(from: string, to: string, amount: number, access: PublicAccess = publicAccess("demo")): PublicQuotes {
  const c = buildExtensionComparison(from, to, amount);
  let rank = 0;
  return {
    query: { from: c.from, to: c.to, amount: c.amount },
    midMarket: { rate: c.mid, asOf: c.midAsOf },
    collectedAt: c.collectedAt,
    comparedProviders: c.compared,
    quotes: c.rows.map((r) => ({
      rank: r.ranked ? ++rank : null,
      aboveLargerPayout: r.tiedAhead,
      provider: { slug: r.slug, name: r.name },
      fee: r.fee,
      exchangeRate: r.rate,
      receiveAmount: r.receive,
      markupPct: r.markupPct,
      speed: r.speed,
      note: r.note,
      firstTransfer: r.firstTransfer ? { rate: r.firstTransfer.rate, limit: r.firstTransfer.limit } : null,
    })),
    compareUrl: c.compareUrl,
    licence: API_LICENCE,
    docs: API_DOCS_URL,
    access,
  };
}

export interface PublicHistory {
  pair: { from: string; to: string };
  /** Daily mid-market rate, oldest first. */
  points: { date: string; rate: number }[];
  licence: typeof API_LICENCE;
  docs: string;
  access: PublicAccess;
}

export function buildPublicHistory(from: string, to: string, access: PublicAccess = publicAccess("demo")): PublicHistory {
  const h = buildExtensionHistory(from, to);
  return {
    pair: { from: h.from, to: h.to },
    points: h.points.map(([date, rate]) => ({ date, rate })),
    licence: API_LICENCE,
    docs: API_DOCS_URL,
    access,
  };
}
