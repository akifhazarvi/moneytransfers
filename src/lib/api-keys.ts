import { randomBytes } from "crypto";
import { FREE_DAILY_LIMIT } from "@/data/api-plans";
import { classifyTrafficSource } from "@/lib/traffic-source";

/**
 * Data API keys: who may call /api/v1 (and /api/ai's quotes), and how much.
 *
 * History. 2026-12-07: keys were introduced as optional, because /api/v1
 * answered 244 calls a day, most of them scripts, while the waitlist had no
 * real signup in three weeks. A week later (2026-12-13) keyless calls had
 * grown to ~300 a day ("RemitHarbour data refresh" alone ~366 one day, plus
 * Python and Node scripts, and apps reading /api/ai's quotes) and not one key
 * had been asked for. Owner decision 2026-12-13: the API stays free, but a
 * caller needs a key, the key arrives only by email (so the address is real),
 * and a free key makes FREE_DAILY_LIMIT requests a day (api-plans.ts): heavy
 * use means writing to us. That breaks v1's "never refused" promise on
 * purpose; the response shape is unchanged.
 *
 * Who is served:
 *   - a valid key, under its daily limit (its record's `limit`, else
 *     FREE_DAILY_LIMIT). Only these answers may be cached by the CDN: their
 *     URL carries the key, so a cached copy reaches nobody without it.
 *   - the live demo on /developers, keyless: a fetch the browser itself marks
 *     same-origin (Sec-Fetch-Site, which page scripts cannot set) from that
 *     page. Never cached, and capped per IP (public-api.ts).
 *   - on /api/ai only: an AI assistant fetching for a person (ChatGPT-User,
 *     Claude-User, Perplexity-User…), keyless and never cached.
 *   - "unchecked": a key-shaped key while the store does not answer in time.
 *     A slow store never takes the API down; never cached.
 * Everyone else gets a 401 (no key, or not one of ours) or a 429 (over the
 * day's limit), each saying how to get or raise a key.
 *
 * Kept in the Upstash store the waitlist uses (api-waitlist.ts):
 *   api:keys          hash, key → JSON {email, at, suspect?, limit?}
 *   api:use:<day>     hash per UTC day, kept 120 days: "key:<key>" (requests
 *                     that reached the function, which is also the count the
 *                     limit reads), "key:unknown", "anon:<client>" (keyless,
 *                     refused since 2026-12-13), "demo", "ai:<who>" for
 *                     /api/ai quotes. The CDN answers repeats of a URL for up
 *                     to an hour without the function. No IP or user agent is
 *                     stored.
 *   api:mail:<email>  set for 24 hours after we email a key, so one address
 *                     gets at most one key email a day.
 * Report: `npm run api:usage`. Raise a key's limit: `npm run api:limit`.
 *
 * Budget (Upstash Free = 500K commands a month, shared with the live activity
 * strip): a keyed call is one EVAL; a refused or demo call is counted with 2
 * commands after the response, and each function instance stops those counts
 * after COUNTS_PER_INSTANCE_DAY a day, so a flood cannot spend the month.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
const RESEND_KEY = process.env.RESEND_API_KEY || "";
const RESEND_FROM = process.env.RESEND_FROM || "";

const keyStoreEnabled = Boolean(URL_ && TOKEN);

export const API_KEYS_HASH = "api:keys";
const USAGE_PREFIX = "api:use:";
const USAGE_TTL_SECONDS = 120 * 86400;
const COUNTS_PER_INSTANCE_DAY = 5000;
/** Lookups that wait longer than this answer "unchecked": a slow store never slows the API. */
const LOOKUP_TIMEOUT_MS = 800;

const KEY_SHAPE = /^smc_[A-Za-z0-9_-]{24}$/;

/** A new key: "smc_" + 24 random URL-safe characters (144 bits). */
export function newApiKey(): string {
  return `smc_${randomBytes(18).toString("base64url")}`;
}

export const isKeyShaped = (value: string | null | undefined): value is string => KEY_SHAPE.test(value || "");

type Command = (string | number)[];

async function pipeline(commands: Command[], timeoutMs?: number): Promise<unknown[]> {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
    ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
  if (!res.ok) throw new Error(`api key store ${res.status}`);
  return ((await res.json()) as { result?: unknown }[]).map((r) => r.result ?? null);
}

/** The command that records a key, for the signup's own pipeline (api-waitlist.ts). */
export function storeKeyCommand(key: string, email: string, at: string, suspect: string): Command {
  return ["HSET", API_KEYS_HASH, key, JSON.stringify({ email, at, ...(suspect ? { suspect } : {}) })];
}

/**
 * What a request's key is. null: none sent. "valid": one we issued.
 * "unknown": not one of ours. "unchecked": the store did not answer in time.
 */
export type KeyStatus = "valid" | "unknown" | "unchecked" | null;

export interface KeyCheck {
  status: KeyStatus;
  /** Requests this key has made today (UTC), this one included; 0 unless valid. */
  used: number;
  /** The key's daily limit; FREE_DAILY_LIMIT unless its record sets one. */
  limit: number;
}

/**
 * Look a key up and count the request against it, in one command: the count
 * is what the daily limit reads, so it cannot be skipped (not even by our
 * own e2e, whose key has its own limit). An unknown key is counted only as
 * "key:unknown", so random keys cannot grow the day's hash.
 */
const CHECK_AND_COUNT = `
local rec = redis.call('HGET', KEYS[1], ARGV[1])
local field = 'key:unknown'
if rec then field = 'key:' .. ARGV[1] end
local n = redis.call('HINCRBY', KEYS[2], field, 1)
redis.call('EXPIRE', KEYS[2], ARGV[2])
if not rec then return {0, 0, ''} end
return {1, n, rec}
`;

export async function checkKey(key: string | null): Promise<KeyCheck> {
  const none = (status: KeyStatus): KeyCheck => ({ status, used: 0, limit: FREE_DAILY_LIMIT });
  if (!key) return none(null);
  if (!isKeyShaped(key)) return none("unknown");
  if (!keyStoreEnabled) return none("unchecked");
  const day = new Date().toISOString().slice(0, 10);
  try {
    const [result] = await pipeline(
      [["EVAL", CHECK_AND_COUNT, 2, API_KEYS_HASH, `${USAGE_PREFIX}${day}`, key, USAGE_TTL_SECONDS]],
      LOOKUP_TIMEOUT_MS,
    );
    const [found, used, raw] = (result as [number, number, string]) ?? [0, 0, ""];
    if (Number(found) !== 1) return none("unknown");
    let limit = FREE_DAILY_LIMIT;
    try {
      const own = Number((JSON.parse(raw) as { limit?: unknown }).limit);
      if (Number.isFinite(own) && own > 0) limit = own;
    } catch {
      /* a record we cannot read keeps the free limit */
    }
    return { status: "valid", used: Number(used) || 0, limit };
  } catch {
    return none("unchecked");
  }
}

/** Seconds until the daily count resets (midnight UTC). */
export function secondsUntilUtcMidnight(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

/** What kind of client made a keyless call, from its user agent alone. */
export function clientClass(userAgent: string): string {
  const ua = userAgent.trim();
  if (!ua) return "none";
  if (/^curl\//i.test(ua)) return "curl";
  if (/python|aiohttp|httpx/i.test(ua)) return "python";
  if (/^node$|node-fetch|undici|axios|got \(|^Deno|^Bun/i.test(ua)) return "node";
  if (/^Go-http-client|okhttp|^Java\/|Apache-HttpClient|^PostmanRuntime|^insomnia/i.test(ua)) return "other-library";
  const source = classifyTrafficSource(ua, null);
  if (source.isBot) return "crawler";
  if (source.source !== "direct" && source.source !== "web") return "ai-assistant";
  if (/^Mozilla\//.test(ua)) return "browser";
  return "other";
}

/** Sources classifyTrafficSource gives an AI assistant that fetched because a person asked. */
const ASSISTANT_SOURCES = new Set(["chatgpt", "perplexity", "claude", "duckduckgo", "bing_ai", "google_ai"]);

/**
 * The assistant behind a request when an AI assistant is fetching for a
 * person (its user agent or referer says so, and it is not a training or
 * index crawler); null otherwise. Used by /api/ai, the assistants' endpoint.
 */
export function assistantSource(userAgent: string | null, referer: string | null): string | null {
  const c = classifyTrafficSource(userAgent, referer);
  return !c.isBot && ASSISTANT_SOURCES.has(c.source) ? c.source : null;
}

/**
 * True for a fetch made by the live demo on /developers: the browser marks it
 * same-origin and cors (Sec-Fetch-* are set by the browser, never by page
 * script), and it was sent from the /developers page. A typed URL, a link or
 * a script without those headers is not the demo.
 */
export function isDemoRequest(headers: Headers): boolean {
  if (headers.get("sec-fetch-site") !== "same-origin") return false;
  const mode = headers.get("sec-fetch-mode");
  if (mode !== "cors" && mode !== "same-origin") return false;
  try {
    return new URL(headers.get("referer") || "").pathname.replace(/\/$/, "").endsWith("/developers");
  } catch {
    return false;
  }
}

let capDay = "";
let capCount = 0;

/**
 * Count a request no key paid for (refused, the demo, or an assistant on
 * /api/ai) under `field`. Never throws; run it after the response (next/server
 * `after`). Keyed requests are counted by checkKey itself.
 */
export async function countUnkeyed(field: string): Promise<void> {
  if (!keyStoreEnabled) return;
  const day = new Date().toISOString().slice(0, 10);
  if (day !== capDay) {
    capDay = day;
    capCount = 0;
  }
  if (++capCount > COUNTS_PER_INSTANCE_DAY) return;
  const hash = `${USAGE_PREFIX}${day}`;
  try {
    await pipeline([
      ["HINCRBY", hash, field, 1],
      ["EXPIRE", hash, USAGE_TTL_SECONDS],
    ]);
  } catch {
    /* a lost count is not worth an error */
  }
}

/**
 * Take the day's one key email for this address (so the form cannot flood
 * someone's inbox). True when this request may send it; also true when the
 * store cannot answer, so an outage never withholds a key.
 */
export async function claimKeyEmail(email: string): Promise<boolean> {
  if (!keyStoreEnabled) return true;
  try {
    const [first] = await pipeline([["SET", `api:mail:${email}`, "1", "NX", "EX", 86400]]);
    return first === "OK";
  } catch {
    return true;
  }
}

/** Give the day's key email back after a send failed, so the reader can try again. */
export async function releaseKeyEmail(email: string): Promise<void> {
  if (!keyStoreEnabled) return;
  try {
    await pipeline([["DEL", `api:mail:${email}`]]);
  } catch {
    /* it expires within a day anyway */
  }
}

/**
 * Email a new key to the address that asked for it. Nothing the visitor typed
 * goes into the email except the address. The email is the only place the key
 * is shown (since 2026-12-13), which is what proves the address is real.
 * True when Resend accepted it.
 */
export async function emailKey(email: string, key: string): Promise<boolean> {
  if (!RESEND_KEY || !RESEND_FROM) return false;
  const example = `https://sendmoneycompare.com/api/v1/quotes?from=USD&to=INR&amount=1000&key=${key}`;
  const text = [
    "Here is your SendMoneyCompare Data API key:",
    "",
    key,
    "",
    "Add it to every request as the key parameter, for example:",
    example,
    "",
    `A free key makes up to ${FREE_DAILY_LIMIT} requests a day (UTC). Repeats of the same URL are usually answered from our cache and do not count.`,
    "Need more, or routes, amounts or fields we do not cover yet? Reply to this email and tell us what you are building: we raise limits by hand while the paid plans are on the waitlist.",
    "",
    "Docs and live demo: https://sendmoneycompare.com/developers",
    "Licence: CC BY 4.0. Credit SendMoneyCompare with a link to https://sendmoneycompare.com.",
    "",
    "We will email you before anything in v1 changes. To have your key and email deleted, reply and say so.",
    "",
    "SendMoneyCompare",
  ].join("\n");
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM.includes("<") ? RESEND_FROM : `SendMoneyCompare <${RESEND_FROM}>`,
        to: [email],
        reply_to: "info@sendmoneycompare.com",
        subject: "Your SendMoneyCompare Data API key",
        text,
      }),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}
