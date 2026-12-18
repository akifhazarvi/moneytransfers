// The people ledger (src/lib/people-ledger.ts): every person by country and day,
// from engaged page to provider, with no consent needed and no id stored.
// Read-only. Run: npm run report:people [-- --days=28] [-- --country=US]
//
// "people" are distinct people per day (a person's daily HMAC in a
// HyperLogLog), so a window's total is person-days: someone who came on three
// days counts three times. Counts (views, clicks, forwards) are events.
//
// Two ways people reach a provider through us: a Send click on our pages
// (our_clicks), or a /go link opened outside our pages — an AI answer, an app,
// a shared link; how each visitor got the link is not known. What partners
// see = fwd site + pressed + direct.
//
// An outside hit's origin is the link's src tag, else its utm_source, else the
// referring site. A src tag we print on our own pages (partner_page-end:…,
// best_apps_guide …) on a hit with no click stamp means the link address was
// taken from our page and requested without our page's click handler: opened
// directly, or tapped before the page's script ran. Our links send no referrer,
// so the hit alone cannot say which; Vercel's request logs can (2026-12-18:
// nine /go/wise hits tagged swift-codes/hong-kong came from China in twelve
// seconds while nobody in China had loaded that page).
const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
if (!url || !token) throw new Error("Configure the Upstash/KV REST env (KV_REST_API_URL, KV_REST_API_TOKEN) in .env.local.");

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];
const days = Math.max(1, Math.min(90, Number(arg("days")) || 28));
const only = arg("country")?.toUpperCase();
const STEPS = ["loaded", "visit", "compared", "clicked", "reached", "outside"];
const dates = Array.from({ length: days }, (_, i) => new Date(Date.now() - (days - 1 - i) * 86400000).toISOString().slice(0, 10));

async function pipeline(commands) {
  const out = [];
  for (let i = 0; i < commands.length; i += 500) {
    const res = await fetch(`${url}/pipeline`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(commands.slice(i, i + 500)) });
    if (!res.ok) throw new Error(`Counter read failed (${res.status})`);
    for (const r of await res.json()) {
      if (r.error) throw new Error(`Counter store error: ${r.error}`);
      out.push(r.result);
    }
  }
  return out;
}

const hashes = await pipeline(dates.map((d) => ["HGETALL", `fun:v1:${d}`]));
const byDay = dates.map((date, i) => {
  const flat = hashes[i] || [];
  const fields = {};
  for (let j = 0; j < flat.length; j += 2) fields[flat[j]] = Number(flat[j + 1]);
  return { date, fields };
});
const countriesOn = byDay.map(({ fields }) => [...new Set(Object.keys(fields).map((f) => f.split(":")[0]))].filter((c) => !only || c === only));
const pfKeys = byDay.flatMap(({ date }, i) => countriesOn[i].flatMap((c) => STEPS.map((s) => `ppl:v1:${date}:${c}:${s}`)));
const pfCounts = pfKeys.length ? await pipeline(pfKeys.map((k) => ["PFCOUNT", k])) : [];
const people = Object.fromEntries(pfKeys.map((k, i) => [k, Number(pfCounts[i]) || 0]));

const blank = () => ({ loaders: 0, loads: 0, people: 0, views: 0, landings: 0, compared: 0, comparers: 0, clicks: 0, clickers: 0, reached: 0, outside: 0, held: 0, fwd_site: 0, fwd_pressed: 0, fwd_direct: 0, fwd_plain: 0, review_on: 0, review_ext: 0 });
const add = (row, field, n) => {
  const [kind, a] = field;
  if (kind === "load") row.loads += n;
  else if (kind === "view") row.views += n;
  else if (kind === "land") { row.landings += n; row.views += n; }
  else if (kind === "compared") row.compared += n;
  else if (kind === "click") row.clicks += n;
  else if (kind === "held") row.held += n;
  else if (kind === "review") row[a === "on" ? "review_on" : "review_ext"] += n;
  else if (kind === "fwd" && `fwd_${a}` in row) row[`fwd_${a}`] += n;
};

const daily = [];
const country = {};
const provider = {};
const landingFrom = {}; // where visits began: utm_<source>, a referring site, or direct → { loaded, engaged }
const goFrom = {}; // where /go links opened outside our pages came from
// src tags on links we publish outside our pages: llms.txt (build-llms-txt.ts),
// the AI quotes API (api/ai), the browser extension. Every other src tag is
// printed on one of our pages.
const PUBLISHED_SRC = new Set(["llms", "ai_api", "extension"]);
const originKind = (from) =>
  from === "none" ? "no referrer"
    : from.startsWith("utm_") ? "link's utm_source"
    : PUBLISHED_SRC.has(from) ? "link we publish"
    : /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(from) ? "referring site"
    : "our page's link address, no click stamp";
for (const [i, { date, fields }] of byDay.entries()) {
  const day = { date, ...blank() };
  for (const [key, n] of Object.entries(fields)) {
    const [cc, ...rest] = key.split(":");
    if (only && cc !== only) continue;
    if (rest[0] === "src" || rest[0] === "lsrc") {
      landingFrom[rest[1]] ??= { from: rest[1], loaded: 0, engaged: 0 };
      landingFrom[rest[1]][rest[0] === "lsrc" ? "loaded" : "engaged"] += n;
    }
    const outsideFrom = rest[0] === "held" ? rest[2] : rest[0] === "fwd" && rest[1] === "direct" ? rest[3] : null;
    if (outsideFrom) {
      goFrom[outsideFrom] ??= { from: outsideFrom, kind: originKind(outsideFrom), forwarded: 0, held_on_review: 0 };
      goFrom[outsideFrom][rest[0] === "held" ? "held_on_review" : "forwarded"] += n;
    }
    country[cc] ??= { country: cc, ...blank() };
    add(day, rest, n);
    add(country[cc], rest, n);
    const slug = rest[0] === "click" || rest[0] === "held" ? rest[1] : rest[0] === "fwd" || rest[0] === "review" ? rest[2] : null;
    if (slug) {
      provider[slug] ??= { provider: slug, ...blank() };
      add(provider[slug], rest, n);
    }
  }
  for (const cc of countriesOn[i]) {
    const p = (s) => people[`ppl:v1:${date}:${cc}:${s}`] || 0;
    country[cc] ??= { country: cc, ...blank() };
    for (const row of [day, country[cc]]) {
      row.loaders += p("loaded");
      row.people += p("visit");
      row.comparers += p("compared");
      row.clickers += p("clicked");
      row.reached += p("reached");
      row.outside += p("outside");
    }
  }
  daily.push(day);
}

const pct = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : "–");
const funnelCols = (r) => ({ people_loaded: r.loaders, pages_loaded: r.loads, people_on_pages: r.people, page_views: r.views, compared: r.comparers, clicked: r.clickers, click_rate: pct(r.clickers, r.people), came_via_go_link: r.outside, reached_provider: r.reached });
const partnerCols = (r) => ({ our_clicks: r.clicks, go_links_from_outside: r.fwd_direct + r.held, fwd_from_our_pages: r.fwd_site, fwd_after_continue: r.fwd_pressed, fwd_direct_from_outside: r.fwd_direct, held_on_review: r.held, partner_sees: r.fwd_site + r.fwd_pressed + r.fwd_direct, plain_site_not_counted: r.fwd_plain });

const active = daily.filter((r) => Object.entries(r).some(([k, v]) => k !== "date" && v));
if (!active.length) {
  console.log(`No ledger data in the last ${days} days${only ? ` for ${only}` : ""}. It starts with the deploy of src/lib/people-ledger.ts (2026-12-18).`);
  process.exit(0);
}
console.log(`\nPEOPLE BY DAY${only ? ` — ${only}` : ""} (distinct people per day; people_loaded = loaded a page and ran its script, from 2026-12-18 evening; people_on_pages = then scrolled, tapped or typed; came_via_go_link = opened a /go link outside our pages; reached = forwarded to a provider)`);
console.table(active.map((r) => ({ date: r.date, ...funnelCols(r) })));
console.log("\nCLICKS AND WHAT PARTNERS SEE, BY DAY");
console.table(active.map((r) => ({ date: r.date, ...partnerCols(r) })));

const sum = daily.reduce((t, r) => { for (const k of Object.keys(t)) t[k] += r[k]; return t; }, blank());
console.log(`\nBY COUNTRY, last ${days} days (people = person-days)`);
console.table(Object.values(country).sort((a, b) => Math.max(b.loaders, b.people) + b.outside - (Math.max(a.loaders, a.people) + a.outside)).map((r) => ({ country: r.country, ...funnelCols(r), our_clicks: r.clicks, partner_sees: r.fwd_site + r.fwd_pressed + r.fwd_direct })));
console.log(`\nBY PROVIDER, last ${days} days`);
console.table(Object.values(provider).sort((a, b) => b.clicks + b.fwd_direct - (a.clicks + a.fwd_direct)).map((r) => ({ provider: r.provider, review_engaged_on_site: r.review_on, review_engaged_elsewhere: r.review_ext, ...partnerCols(r) })));
console.log(`\nWHERE VISITS BEGAN, last ${days} days (landing pages loaded, and of those engaged; utm_ = the link's utm_source; direct = no referrer: apps, AI chat apps, bookmarks, typed)`);
console.table(Object.values(landingFrom).sort((a, b) => Math.max(b.loaded, b.engaged) - Math.max(a.loaded, a.engaged)).slice(0, 30));
console.log(`\nWHERE /go LINKS FROM OUTSIDE CAME FROM, last ${days} days (the link's src tag, else its utm_source, else the referring site; none = no referrer sent)`);
console.table(Object.values(goFrom).sort((a, b) => b.forwarded + b.held_on_review - (a.forwarded + a.held_on_review)).slice(0, 30));
console.log("\nTOTAL", { ...funnelCols(sum), ...partnerCols(sum) });
console.log("\nour_clicks: Send clicks on our pages (any device; not the click token). go_links_from_outside: /go links opened outside our pages (AI answers, apps, shared links; how each visitor got the link is not known) — forwarded at once for TapTap and a direct sponsor, held on the review page for the rest. plain_site_not_counted: a Continue without the pressed mark, sent to the provider's plain site, never to a partner link. Only self-identifying crawler user agents are left out.");
console.log("\nkind \"our page's link address, no click stamp\": the link carries a src tag we print on one of our pages, but the hit had no click stamp — the address was opened directly, or tapped before the page's script ran. Our links send no referrer, so only Vercel's request logs (country, browser, time; one day kept) can tell which.");
