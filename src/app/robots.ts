import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  // Single wildcard group — the canonical form per Google's own robots.txt
  // docs. Per-bot groups only add value when bots get DIFFERENT rules; ours
  // all share one policy, so ~18 identical groups were pure redundancy. A
  // crawler obeys only the most-specific matching group, so `*` covers every
  // search + AI bot (Googlebot, bingbot, GPTBot, ClaudeBot, PerplexityBot,
  // CCBot, etc.) identically.
  //
  // Disallow rationale (this site is SERVER-RENDERED, so Google never needs
  // /api/ to render a page — blocking it costs zero SEO):
  //   /api/   — data/search/cron endpoints; crawling them burns serverless
  //             compute for no ranking value. Blocked.
  //   /api/ai — EXCEPTION: the public, CORS-enabled live-quotes endpoint built
  //             for AI assistants (see /for-ai). Allow listed above the /api/
  //             block so AI crawlers can reach it (Allow beats Disallow on the
  //             more-specific path).
  //   /go/, /out/ — affiliate redirect routes (302s, not content).
  //
  // No `Allow: /`. Everything not disallowed is allowed already, and the line
  // broke the file for parsers that take the FIRST matching rule instead of
  // the longest (RFC 9309): Python's urllib.robotparser before 3.14 and many
  // simple bots read `Allow: /` before `Disallow: /go/` and crawled /go/,
  // /out/ and /api/ (SEO audit 2026-12-18: its crawler fetched 37 /go/ review
  // pages). Next prints every Allow before every Disallow, so the file reads
  // `Allow: /api/ai`, `Disallow: /api/`, `/go/`, `/out/`: the same answer
  // under both rules. Google and Bing use longest match and see no change.
  //
  // No `Host` directive: non-standard Yandex-only extension that Google never
  // supported and Bing ignores; validators flag it as an error. Canonical
  // domain is enforced via the www→non-www 301 in middleware + rel=canonical.
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/api/ai"],
        disallow: ["/api/", "/go/", "/out/"],
      },
      // No AdSense (Mediapartners-Google) group, owner decision 2026-12-13:
      // the site is open to every crawler on every page. A group scoping the
      // ad crawler to /guides/, /news/ and the homepage (979419d41d, after
      // AdSense flagged "low value content") was removed. Google's ad crawlers
      // ignore the `*` group, so with no group of its own the ad crawler
      // may read any page.
    ],
    // One sitemap here: sitemap.xml, the Bing sitemap (includes Bing-only
    // pages served `googlebot: noindex`). sitemap-google.xml, the Google
    // subset, is submitted in Search Console only and not named here — the
    // freelancer's round-3 follow-up, 2026-10-06 (it was listed here too from
    // 2026-09-27).
    sitemap: "https://sendmoneycompare.com/sitemap.xml",
  };
}
