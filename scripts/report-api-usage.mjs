#!/usr/bin/env node
/**
 * Data API usage (src/lib/api-keys.ts): requests that reached /api/v1 (and
 * /api/ai's quotes) per UTC day, keyless ones by kind of client, keyed ones by
 * key with its owner, its daily limit and the days it went past it.
 *
 *   npm run api:usage              # last 14 days
 *   npm run api:usage -- --days=60
 *
 * Counts are requests the CDN did not answer from cache (it serves repeats of
 * one URL for up to an hour), so read them as demand, not as every call. The
 * output holds email addresses: keep it out of the repo.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
if (!URL_ || !TOKEN) {
  console.error("Set KV_REST_API_URL and KV_REST_API_TOKEN (run with --env-file=.env.local).");
  process.exit(1);
}

const daysArg = process.argv.find((a) => a.startsWith("--days="));
const DAYS = Math.max(1, Math.min(120, Number(daysArg?.split("=")[1]) || 14));

async function pipeline(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis ${res.status}: ${await res.text()}`);
  return (await res.json()).map((r) => r.result);
}

const pairs = (flat) => {
  const out = [];
  for (let i = 0; i < (flat?.length ?? 0); i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
};

const days = [];
for (let i = DAYS - 1; i >= 0; i--) days.push(new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10));

const [keysFlat, ...usage] = await pipeline([["HGETALL", "api:keys"], ...days.map((d) => ["HGETALL", `api:use:${d}`])]);
const owners = new Map(
  pairs(keysFlat).map(([key, json]) => {
    try {
      return [key, JSON.parse(json)];
    } catch {
      return [key, {}];
    }
  }),
);

// Fields (api-keys.ts): "key:<key>" served or over its limit; "key:unknown",
// "anon:<client>" refused (keyless calls were served until 2026-12-13);
// "demo" the /developers demo; "ai:…" the same for /api/ai quotes, where
// "ai:assistant:<who>" is an AI assistant served without a key.
const perKey = new Map();
const perKeyDays = new Map();
const classes = new Set();
const rows = days.map((day, i) => {
  const counts = Object.fromEntries(pairs(usage[i]).map(([f, n]) => [f, Number(n)]));
  let anon = 0;
  let keyed = 0;
  for (const [rawField, n] of Object.entries(counts)) {
    const field = rawField.replace(/^ai:/, "");
    const isKey = field.startsWith("key:") && field !== "key:unknown";
    if (isKey) {
      keyed += n;
      const key = field.slice(4);
      perKey.set(key, (perKey.get(key) ?? 0) + n);
      perKeyDays.set(key, [...(perKeyDays.get(key) ?? []), [day, n]]);
    } else {
      if (rawField.startsWith("anon:") || rawField.startsWith("ai:anon:")) anon += n;
      classes.add(rawField);
    }
  }
  return { day, anon, keyed, counts };
});

const cols = [...classes].sort();
const label = (c) => c.replace(/^(ai:)?(anon|key):/, "$1");
console.log(`Data API requests reaching the server, last ${DAYS} days (UTC)\n`);
console.log(["day       ", "keyless", "keyed", ...cols.map(label)].join("  "));
for (const r of rows) {
  if (!Object.keys(r.counts).length) continue;
  console.log([r.day, String(r.anon).padStart(7), String(r.keyed).padStart(5), ...cols.map((c) => String(r.counts[c] ?? 0).padStart(label(c).length))].join("  "));
}
const total = (f) => rows.reduce((s, r) => s + r[f], 0);
console.log(`\nTotal: ${total("anon")} keyless (refused from 2026-12-13), ${total("keyed")} keyed.`);

const FREE_DAILY_LIMIT = 100; // src/data/api-plans.ts
console.log(`\nKeys issued: ${owners.size} (${[...owners.values()].filter((o) => o.suspect).length} from suspect signups)`);
const ranked = [...owners.entries()]
  .map(([key, o]) => {
    const limit = Number(o.limit) > 0 ? Number(o.limit) : FREE_DAILY_LIMIT;
    const daily = perKeyDays.get(key) ?? [];
    return {
      key,
      email: o.email ?? "?",
      at: (o.at ?? "").slice(0, 10),
      suspect: o.suspect ?? "",
      limit,
      requests: perKey.get(key) ?? 0,
      peak: Math.max(0, ...daily.map(([, n]) => n)),
      overDays: daily.filter(([, n]) => n > limit).length,
    };
  })
  .sort((a, b) => b.requests - a.requests || b.at.localeCompare(a.at));
for (const k of ranked.slice(0, 50)) {
  const over = k.overDays ? `  OVER LIMIT on ${k.overDays} day(s): write to them` : "";
  console.log(`  ${String(k.requests).padStart(6)}  peak ${String(k.peak).padStart(5)}/${k.limit}  ${k.at}  ${k.email}${k.suspect ? ` [suspect: ${k.suspect}]` : ""}  ${k.key.slice(0, 10)}…${over}`);
}
