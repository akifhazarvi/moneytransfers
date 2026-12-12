/**
 * IndexNow for what changed: after a production deploy, submit only the live
 * sitemap URLs whose <lastmod> is within the last DAYS days.
 *
 * Why (2026-12-13): scrape.yml and scrape-browsers.yml ran ping-indexnow.ts
 * after every scrape run, submitting all ~636 sitemap URLs about five times a
 * day. Since 2026-10-28 data commits deploy at most once per UTC day, so most of
 * those pings announced changes that never shipped, and every one of them
 * contradicted the sitemap, whose lastmod is the content date (rule 16: 314 URLs
 * at 2026-10-09). IndexNow is for added, updated or deleted URLs; a site that
 * keeps submitting unchanged ones teaches the engines to discount it. Bing clicks
 * fell from ~190/wk (Oct) to ~70/wk (Dec) while it did.
 *
 * Runs from .github/workflows/indexnow.yml on every successful production
 * deployment. No dependencies: plain Node 20+ (fetch). The full-site submission
 * stays available by hand for a deploy that changes URLs or indexing (rule 11):
 * `npm run ping:indexnow`.
 *
 *   node scripts/indexnow-changed.mjs [--days=2] [--dry-run]
 */
const SITE_URL = "https://sendmoneycompare.com";
const KEY = process.env.INDEXNOW_KEY || "504f73e915dcbe38e02c363c31409cad";
const args = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const DAYS = Number(args.days ?? 2);
const DRY = "dry-run" in args;

const res = await fetch(`${SITE_URL}/sitemap.xml`, { headers: { "User-Agent": "SendMoneyCompare-IndexNow/1.0 (+https://sendmoneycompare.com)" } });
if (!res.ok) {
  console.error(`sitemap.xml: HTTP ${res.status}`);
  process.exit(1);
}
const xml = await res.text();
const cutoff = Date.now() - DAYS * 86400_000;
const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
  loc: /<loc>([^<]+)<\/loc>/.exec(u)?.[1],
  lastmod: /<lastmod>([^<]+)<\/lastmod>/.exec(u)?.[1],
}));
const changed = entries.filter((e) => e.loc && e.lastmod && Date.parse(e.lastmod) >= cutoff).map((e) => e.loc);
console.log(`IndexNow: ${changed.length} of ${entries.length} sitemap URLs have lastmod within ${DAYS} day(s)`);
for (const u of changed) console.log(`  ${u}`);
if (changed.length === 0 || DRY) process.exit(0);

const post = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8", "User-Agent": "SendMoneyCompare-IndexNow/1.0 (+https://sendmoneycompare.com)" },
  body: JSON.stringify({ host: new URL(SITE_URL).host, key: KEY, keyLocation: `${SITE_URL}/${KEY}.txt`, urlList: changed }),
});
console.log(`IndexNow: HTTP ${post.status}`);
process.exit(post.ok || post.status === 202 ? 0 : 1);
