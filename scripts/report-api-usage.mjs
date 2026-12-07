#!/usr/bin/env node
/**
 * Data API usage (src/lib/api-keys.ts): requests that reached /api/v1 per UTC
 * day, keyless ones by kind of client, keyed ones by key with its owner.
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

const perKey = new Map();
const classes = new Set();
const rows = days.map((day, i) => {
  const counts = Object.fromEntries(pairs(usage[i]).map(([f, n]) => [f, Number(n)]));
  let anon = 0;
  let keyed = 0;
  for (const [field, n] of Object.entries(counts)) {
    if (field.startsWith("anon:")) {
      anon += n;
      classes.add(field);
    } else if (field === "key:unknown") {
      classes.add(field);
    } else if (field.startsWith("key:")) {
      keyed += n;
      const key = field.slice(4);
      perKey.set(key, (perKey.get(key) ?? 0) + n);
    }
  }
  return { day, anon, keyed, counts };
});

const cols = [...classes].sort();
console.log(`Data API requests reaching the server, last ${DAYS} days (UTC)\n`);
console.log(["day       ", "keyless", "keyed", ...cols.map((c) => c.replace(/^(anon|key):/, ""))].join("  "));
for (const r of rows) {
  if (!r.anon && !r.keyed && !r.counts["key:unknown"]) continue;
  console.log([r.day, String(r.anon).padStart(7), String(r.keyed).padStart(5), ...cols.map((c) => String(r.counts[c] ?? 0).padStart(c.length - c.indexOf(":") - 1))].join("  "));
}
const total = (f) => rows.reduce((s, r) => s + r[f], 0);
console.log(`\nTotal: ${total("anon")} keyless, ${total("keyed")} keyed.`);

console.log(`\nKeys issued: ${owners.size} (${[...owners.values()].filter((o) => o.suspect).length} from suspect signups)`);
const ranked = [...owners.entries()]
  .map(([key, o]) => ({ key, email: o.email ?? "?", at: (o.at ?? "").slice(0, 10), suspect: o.suspect ?? "", requests: perKey.get(key) ?? 0 }))
  .sort((a, b) => b.requests - a.requests || b.at.localeCompare(a.at));
for (const k of ranked.slice(0, 50)) {
  console.log(`  ${String(k.requests).padStart(6)}  ${k.at}  ${k.email}${k.suspect ? ` [suspect: ${k.suspect}]` : ""}  ${k.key.slice(0, 10)}…`);
}
