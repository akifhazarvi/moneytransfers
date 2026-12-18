#!/usr/bin/env node
/**
 * Sponsor readout from Impact, the network Western Union pays us through.
 *
 *   node --env-file=.env.local scripts/report-sponsors.mjs [--from=YYYY-MM-DD] [--to=YYYY-MM-DD]
 *
 * Needs IMPACT_ACCOUNT_SID and IMPACT_AUTH_TOKEN (Impact > Settings > API;
 * the token reads Reports, not Clicks or Actions). Defaults to the running
 * term (src/data/sponsorships.ts) up to today.
 *
 * What it prints, and how to read it:
 *  - by day, ad (creative), country, device and referring page: Impact's own
 *    counts. "raw" is every hit on the tracking link; "counted" is what Impact
 *    keeps after its own filtering, and the number Western Union sees.
 *  - by click id (our subId1, smc_<base36 ms>_<rand>): each click's time, so
 *    our own test clicks (smc_test*, and any you name with --ignore) can be
 *    taken out, and the US/CA share is read on the rest.
 *
 * Judge the sponsorship on counted clicks from the US and Canada and on
 * actions (new customers, $20 each), never on raw clicks: on day one most
 * raw clicks were bare hits from countries WU does not pay for, which is why
 * /go now shows them the review page first (redirect-decision.ts).
 * GA4's provider_clicked (placement, provider) is the on-page side of the same
 * clicks; read it beside this, same dates (memory: three click counts).
 */

const SID = process.env.IMPACT_ACCOUNT_SID;
const TOKEN = process.env.IMPACT_AUTH_TOKEN;
if (!SID || !TOKEN) {
  console.error("Set IMPACT_ACCOUNT_SID and IMPACT_AUTH_TOKEN (node --env-file=.env.local …).");
  process.exit(1);
}

const arg = (name, fallback) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const today = new Date().toISOString().slice(0, 10);
const from = arg("from", "2026-12-18");
const to = arg("to", today);
const ignore = new Set((arg("ignore", "") || "").split(",").filter(Boolean));

// Reports name the same measures differently: by_day has no raw clicks and
// calls earnings Total_Cost (what the advertiser paid, i.e. what we earn).
const METRICS = ["raw_impressions", "Impressions", "raw_clicks", "Clicks", "Actions", "Earnings", "sale_amount", "Sale_zzzAmount", "Action_Cost"];
const auth = "Basic " + Buffer.from(`${SID}:${TOKEN}`).toString("base64");

async function report(id) {
  const rows = [];
  for (let page = 1; page < 50; page++) {
    const url = `https://api.impact.com/Mediapartners/${SID}/Reports/${id}?START_DATE=${from}&END_DATE=${to}&PageSize=1000&Page=${page}`;
    const res = await fetch(url, { headers: { Authorization: auth, Accept: "application/json" } });
    if (!res.ok) throw new Error(`${id}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const body = await res.json();
    rows.push(...(body.Records ?? []));
    if (!body["@nextpageuri"]) break;
  }
  return rows;
}

const num = (v) => Number.parseFloat(v || "0") || 0;
const labelOf = (row) => {
  const key = Object.keys(row).find((k) => !METRICS.includes(k) && k !== "Campaign" && !/^(CPC_Cost|Click_Cost|Other_Cost|Total_Cost|AOV|E.*P.*[AC]|CzzzR)$/.test(k));
  return key ? String(row[key] || "(none)") : "(row)";
};

function table(title, rows, { limit = 25 } = {}) {
  const agg = new Map();
  for (const r of rows) {
    const k = labelOf(r);
    const a = agg.get(k) ?? { raw: 0, hasRaw: false, counted: 0, imps: 0, actions: 0, earnings: 0 };
    if ("raw_clicks" in r) a.hasRaw = true;
    a.raw += num(r.raw_clicks);
    a.counted += num(r.Clicks);
    a.imps += num(r.Impressions);
    a.actions += num(r.Actions);
    a.earnings += num(r.Earnings ?? r.Total_Cost);
    agg.set(k, a);
  }
  const list = [...agg.entries()].sort((x, y) => y[1].raw - x[1].raw || y[1].counted - x[1].counted || x[0].localeCompare(y[0]));
  console.log(`\n${title}`);
  console.log("  " + "".padEnd(44) + "raw".padStart(6) + "counted".padStart(9) + "views".padStart(7) + "actions".padStart(9) + "earned".padStart(9));
  for (const [k, a] of list.slice(0, limit)) {
    console.log("  " + k.slice(0, 43).padEnd(44) + (a.hasRaw ? String(a.raw) : "–").padStart(6) + String(a.counted).padStart(9) + String(a.imps).padStart(7) + String(a.actions).padStart(9) + a.earnings.toFixed(2).padStart(9));
  }
  if (list.length > limit) console.log(`  … ${list.length - limit} more`);
  return agg;
}

/** smc_<base36 ms>_<rand> → ISO minute, or null for ids we did not mint. */
function clickTime(id) {
  const m = /^smc_([0-9a-z]+)_[0-9a-z]+$/.exec(id || "");
  if (!m) return null;
  const ms = Number.parseInt(m[1], 36);
  return ms > 1.7e12 && ms < 2.1e12 ? new Date(ms).toISOString().slice(0, 16).replace("T", " ") : null;
}

console.log(`Impact, Western Union North America, ${from} → ${to}`);
const [byDay, byAd, byCountry, byDevice, byRef, bySubid] = await Promise.all(
  ["partner_performance_by_day", "partner_performance_by_ad", "partner_performance_by_country", "partner_performance_by_device", "partner_performance_by_ref_url", "partner_performance_by_subid"].map((id) =>
    report(id).catch((e) => {
      console.error(`  (${e.message})`);
      return [];
    }),
  ),
);

table("By day", byDay, { limit: 120 });
table("By ad (3869907 text link, 3957404 first-transfer offer, 4095564 video)", byAd);
const countries = table("By country (Impact's own geo)", byCountry);
table("By device", byDevice);
table("By referring page", byRef);

let mine = 0, tests = 0, foreign = 0;
const timeline = [];
for (const r of bySubid) {
  const id = r.pubsubid1_ || r.SubId1 || "";
  if (/^smc_test/.test(id) || ignore.has(id)) { tests += num(r.raw_clicks); continue; }
  const t = clickTime(id);
  if (t) { mine += num(r.raw_clicks); timeline.push([t, id, num(r.raw_clicks), num(r.Clicks)]); }
  else foreign += num(r.raw_clicks);
}
timeline.sort((a, b) => a[0].localeCompare(b[0]));
console.log(`\nBy click id: ${mine} raw from our /go links, ${tests} test, ${foreign} without one of our ids`);
for (const [t, id, raw, counted] of timeline.slice(-40)) console.log(`  ${t} UTC  ${id.padEnd(26)} raw ${raw}  counted ${counted}`);

let usca = 0, all = 0;
for (const [k, a] of countries) {
  all += a.counted;
  if (/^(US|CA)\b|United States|Canada/i.test(k)) usca += a.counted;
}
console.log(`\nCounted clicks from the US and Canada: ${usca} of ${all}. Our own test clicks are in Impact's country rows too (Colorado, Dec 18 01:52–02:06 UTC): take them out by hand.`);
