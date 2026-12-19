/**
 * The click log: one line for every hit on a /go or /out link, every
 * provider, kept 90 days. Owner, 2026-12-19, after Impact showed 19 Western
 * Union clicks: "make sure its loggin eveythting".
 *
 * The people ledger (people-ledger.ts) keeps daily counts, and Vercel's
 * request log keeps every hit for one day only, with no click id, so a
 * partner's report could be matched to ours only by guessing from times. This
 * log keeps the click id we send the partner (Impact subId1, Partnerize
 * clickref, …) beside where the response sent the visitor, so
 * `npm run report:sponsors` can match Impact's clicks one by one and list
 * every click we forwarded that the network never recorded.
 *
 *   clk:v1:<YYYY-MM-DD>   Redis list (UTC day), one JSON line per hit, RPUSH.
 *                         The key expires 90 days after its first line.
 *
 * What a line holds (ClickLogEntry): time, route, provider, the click id,
 * where it went (the partner's link, the provider's plain site, our review
 * page, or nothing for a self-declared crawler) and the destination host,
 * where the click began (our pages, a /go link opened elsewhere, a Continue),
 * country (Vercel's), src tag, creative, route and amount, the referring
 * host, and the user agent. No IP address, no visitor id, no cookie: the
 * click id is minted per click and is what the partner already receives.
 *
 * Budget (Upstash Free, 500K commands a month, shared with activity-store.ts
 * and people-ledger.ts): one RPUSH per hit, plus one EXPIRE a day. ~1,500
 * hits a day in Dec 2026 (429 of them self-declared crawlers) is ~45K
 * commands and, at ~300 bytes a line, ~40 MB over 90 days of the 256 MB.
 * Every write is caught: logging never fails or delays a redirect (called in
 * after()).
 */

const KEEP_SECONDS = 90 * 86400;
const URL_ = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";

export interface ClickLogEntry {
  /** Time of the hit, ms since epoch. */
  t: number;
  /** Which redirect route answered. */
  r: "go" | "out";
  /** Provider slug as requested. */
  p: string;
  /** The click id sent to the partner (subId1 at Impact), or the one minted for this hit. */
  id: string;
  /**
   * Where the response sent the visitor: "partner" (the provider's link from
   * getAffiliateUrl: the affiliate link where there is one, `host` says
   * which), "plain" (the provider's own site, not a partner click), "own"
   * (our own comparison: a provider with no link), "review" (our review page
   * first), "crawler" (a self-declared crawler: review page, never forwarded),
   * "limited" (429 from the per-IP rate limit, 20 hits a minute).
   */
  to: "partner" | "plain" | "own" | "review" | "crawler" | "limited";
  /** Destination host for a forward (westernunionfinancial.sjv.io, …). */
  host?: string;
  /** Where the click began: our pages (click stamp), a /go link opened elsewhere, or a Continue. */
  from: "site" | "outside" | "continue";
  /** Country from Vercel's x-vercel-ip-country. */
  c?: string;
  src?: string;
  ad?: string;
  /** Route priced, "USD-INR". */
  rt?: string;
  amt?: number;
  /** Referring host, when the browser sent one. */
  ref?: string;
  /** User agent, first 200 characters. */
  ua: string;
}

const dayKey = (t: number) => `clk:v1:${new Date(t).toISOString().slice(0, 10)}`;

async function pipeline(commands: (string | number)[][]): Promise<unknown[]> {
  const url = URL_();
  const token = TOKEN();
  if (!url || !token) return [];
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) return [];
  return ((await res.json()) as { result?: unknown }[]).map((r) => r.result ?? null);
}

/** One line per hit. RPUSH returns the list's length: 1 means the day's key is new and needs its expiry. */
export async function logClick(entry: ClickLogEntry): Promise<void> {
  try {
    const key = dayKey(entry.t);
    const line: ClickLogEntry = { ...entry, ua: entry.ua.slice(0, 200) };
    const [length] = await pipeline([["RPUSH", key, JSON.stringify(line)]]);
    if (Number(length) === 1) await pipeline([["EXPIRE", key, KEEP_SECONDS]]);
  } catch {
    /* a log line must never fail the redirect it rides on */
  }
}

/** Every line of one UTC day (YYYY-MM-DD), oldest first. */
export async function readClickLog(day: string): Promise<ClickLogEntry[]> {
  const [raw] = await pipeline([["LRANGE", `clk:v1:${day}`, 0, -1]]);
  return (Array.isArray(raw) ? raw : []).flatMap((s) => {
    try {
      return [JSON.parse(String(s)) as ClickLogEntry];
    } catch {
      return [];
    }
  });
}

/** Host of a redirect destination, or undefined when it is not an absolute URL. */
export function destinationHost(url: string): string | undefined {
  try {
    return new URL(url).host;
  } catch {
    return undefined;
  }
}
