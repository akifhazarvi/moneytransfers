import { randomBytes } from "crypto";
import { classifyTrafficSource } from "@/lib/traffic-source";

/**
 * Free Data API keys, and how much /api/v1 is used.
 *
 * Why keys exist (owner, 2026-12-07): /api/v1 answered 244 calls in one day,
 * most of them scripts (curl, Node, Python, a "RemitWise-ingest" pipeline),
 * while the waitlist had no real signups in three weeks. Without a key there
 * is no way to reach whoever is building on the data. A key costs one email on
 * /developers, is shown at once and emailed, and is optional: keyless calls
 * keep working exactly as before, because v1 is a contract (public-api.ts).
 * An unknown key is served all the same; the response says so in `access`.
 * A key raises no limit: the per-IP WAF rule applies to everyone.
 *
 * Kept in the Upstash store the waitlist uses (api-waitlist.ts):
 *   api:keys          hash, key → JSON {email, at, suspect?}
 *   api:use:<day>     hash per UTC day, kept 120 days: "key:<key>",
 *                     "key:unknown" or "anon:<client>" → requests that reached
 *                     the function. The CDN answers repeats of a URL for up to
 *                     an hour without it, so these count distinct requests an
 *                     hour, not every call. No IP or user agent is stored.
 *   api:mail:<email>  set for 24 hours after we email a key, so one address
 *                     gets at most one key email a day.
 * Report: `npm run api:usage`.
 *
 * Budget (Upstash Free = 500K commands a month, shared with the live activity
 * strip): an uncached keyless call costs 2 commands, a keyed one 3, and each
 * function instance stops counting after COUNTS_PER_INSTANCE_DAY a day, so a
 * flood of cache-busting URLs cannot spend the month.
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

export async function lookupKey(key: string | null): Promise<KeyStatus> {
  if (!key) return null;
  if (!isKeyShaped(key)) return "unknown";
  if (!keyStoreEnabled) return "unchecked";
  try {
    const [found] = await pipeline([["HEXISTS", API_KEYS_HASH, key]], LOOKUP_TIMEOUT_MS);
    return Number(found) === 1 ? "valid" : "unknown";
  } catch {
    return "unchecked";
  }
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

let capDay = "";
let capCount = 0;

/** Count one request that reached /api/v1. Never throws; run it after the response (next/server `after`). */
export async function countApiCall(status: KeyStatus, key: string | null, userAgent: string): Promise<void> {
  if (!keyStoreEnabled) return;
  const day = new Date().toISOString().slice(0, 10);
  if (day !== capDay) {
    capDay = day;
    capCount = 0;
  }
  if (++capCount > COUNTS_PER_INSTANCE_DAY) return;
  const field = status === "valid" && key ? `key:${key}` : status ? "key:unknown" : `anon:${clientClass(userAgent)}`;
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
 * Email a new key to the address that asked for it, at most once a day per
 * address (so the form cannot be used to flood someone's inbox). Nothing the
 * visitor typed goes into the email except the address. True when sent.
 */
export async function emailKey(email: string, key: string): Promise<boolean> {
  if (!RESEND_KEY || !RESEND_FROM || !keyStoreEnabled) return false;
  try {
    const [first] = await pipeline([["SET", `api:mail:${email}`, "1", "NX", "EX", 86400]]);
    if (first !== "OK") return false;
  } catch {
    return false;
  }
  const example = `https://sendmoneycompare.com/api/v1/quotes?from=USD&to=INR&amount=1000&key=${key}`;
  const text = [
    "Here is your SendMoneyCompare Data API key:",
    "",
    key,
    "",
    "Add it to any request as the key parameter, for example:",
    example,
    "",
    "Keys are free. Calls without a key keep working; with one, we can tell you before anything in v1 changes.",
    "Docs and live demo: https://sendmoneycompare.com/developers",
    "",
    "Reply to this email to tell us what you are building, or to ask for routes, amounts or fields we do not cover yet.",
    "To have your key and email deleted, reply and say so.",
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
