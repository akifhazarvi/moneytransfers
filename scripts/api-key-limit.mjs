#!/usr/bin/env node
/**
 * Raise (or reset) a Data API key's daily limit (src/lib/api-keys.ts). Free
 * keys make FREE_DAILY_LIMIT requests a day; when someone writes in, this is
 * how we give them more while the paid plans are on the waitlist.
 *
 *   npm run api:limit -- <email|key>            # show the key(s) and their limits
 *   npm run api:limit -- <email|key> 5000       # set a limit on every key of that email
 *   npm run api:limit -- <email|key> default    # back to the free limit
 *
 * Takes effect on the key's next request. Prints email addresses: keep the
 * output out of the repo.
 */

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
if (!URL_ || !TOKEN) {
  console.error("Set KV_REST_API_URL and KV_REST_API_TOKEN (run with --env-file=.env.local).");
  process.exit(1);
}

const [who, limitArg] = process.argv.slice(2);
if (!who) {
  console.error("Usage: npm run api:limit -- <email|key> [limit|default]");
  process.exit(1);
}

async function pipeline(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis ${res.status}: ${await res.text()}`);
  return (await res.json()).map((r) => r.result);
}

const [flat] = await pipeline([["HGETALL", "api:keys"]]);
const matches = [];
for (let i = 0; i < (flat?.length ?? 0); i += 2) {
  let record = {};
  try {
    record = JSON.parse(flat[i + 1]);
  } catch {
    /* unreadable record: still listable by key */
  }
  if (flat[i] === who || (record.email ?? "").toLowerCase() === who.toLowerCase()) matches.push([flat[i], record]);
}
if (!matches.length) {
  console.error(`No key for ${who}.`);
  process.exit(1);
}

let limit;
if (limitArg === "default") limit = null;
else if (limitArg !== undefined) {
  limit = Number(limitArg);
  if (!Number.isInteger(limit) || limit < 1) {
    console.error("The limit must be a whole number above 0, or 'default'.");
    process.exit(1);
  }
}

if (limitArg !== undefined) {
  await pipeline(
    matches.map(([key, record]) => {
      const rest = { ...record };
      delete rest.limit;
      return ["HSET", "api:keys", key, JSON.stringify(limit === null ? rest : { ...rest, limit })];
    }),
  );
}
for (const [key, record] of matches) {
  const now = limitArg === undefined ? record.limit : limit;
  console.log(`${key.slice(0, 10)}…  ${record.email ?? "?"}  issued ${(record.at ?? "").slice(0, 10)}  limit ${now ?? "free default (100)"}${limitArg !== undefined ? "  (updated)" : ""}`);
}
