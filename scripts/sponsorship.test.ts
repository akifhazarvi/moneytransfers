import assert from "node:assert/strict";
import test from "node:test";
import { getAffiliateUrl, trackedProviderHref, untrackedProviderUrl } from "../src/lib/affiliate";
import { decideRedirect, reviewPath } from "../src/lib/redirect-decision";
import { activeSponsorship, routeSponsorship, routeTier } from "../src/data/sponsorships";

// Run: npx tsx --test scripts/sponsorship.test.ts

const IN_TERM = "2027-01-15";
const BEFORE = "2026-12-17"; // the day before the term starts (2026-12-18)
const AFTER = "2027-04-01";

test("Western Union goes through its Impact link and lands on the sender's own country page", () => {
  const cases: [string | undefined, string | undefined, string | null][] = [
    ["USD", "INR", "https://www.westernunion.com/us/en/send-money-to-india.html"],
    ["USD", "GTQ", "https://www.westernunion.com/us/en/send-money-to-guatemala.html"],
    ["CAD", "PHP", "https://www.westernunion.com/ca/en/send-money-to-philippines.html"],
    // Verified missing on that site: the market's home page instead.
    ["CAD", "DOP", "https://www.westernunion.com/ca/en/home.html"],
    ["USD", "GBP", "https://www.westernunion.com/us/en/home.html"],
    // A currency shared by several countries has no single page.
    ["USD", "EUR", "https://www.westernunion.com/us/en/home.html"],
    ["GBP", "INR", "https://www.westernunion.com/gb/en/home.html"],
    // A sender without a verified Western Union site: the geo-redirecting root.
    ["EUR", "INR", "https://www.westernunion.com/"],
    // No route at all: Impact's own landing.
    [undefined, undefined, null],
  ];
  for (const [from, to, landing] of cases) {
    const url = new URL(getAffiliateUrl("western-union", {
      sourceCurrency: from, targetCurrency: to, sourceAmount: 500,
      clickId: "smc_test", corridor: from && to ? `${from}-${to}` : undefined, source: "sponsor_western-union:corridor:priority",
    }));
    assert.equal(url.hostname, "westernunionfinancial.sjv.io");
    assert.equal(url.pathname, "/c/8475418/3869907/51756");
    assert.equal(url.searchParams.get("u"), landing, `${from}->${to}`);
    assert.equal(url.searchParams.get("subId1"), "smc_test");
    if (from && to) assert.equal(url.searchParams.get("subId2"), `${from}-${to}`);
    assert.equal(url.searchParams.get("subId3"), "sponsor_western-union:corridor:priority");
  }
});

test("a cited Western Union page is tracked through /go and lands on that page", () => {
  const href = trackedProviderHref("https://www.westernunion.com/us/en/legal/terms-conditions.html", "guide_body");
  assert.equal(href, "/go/western-union?page=%2Fus%2Fen%2Flegal%2Fterms-conditions.html&src=guide_body");
  const url = new URL(getAffiliateUrl("western-union", { page: "/us/en/legal/terms-conditions.html" }));
  assert.equal(url.searchParams.get("u"), "https://www.westernunion.com/us/en/legal/terms-conditions.html");
  // A path we will not hand on (query smuggling) keeps the plain URL.
  assert.equal(trackedProviderHref("https://www.westernunion.com/us/en/x.html?next=evil"), "/go/western-union?page=%2Fus%2Fen%2Fx.html&src=content_link");
});

test("a Continue nobody pressed forwards to the plain site, never through the network link", () => {
  const base = { provider: "western-union", isBot: false, continued: true } as const;
  assert.deepEqual(decideRedirect({ ...base, tokenStatus: "absent" }), { outcome: "redirect", genuineClick: false, gated: false, untracked: true });
  assert.equal(decideRedirect({ ...base, tokenStatus: "absent", confirmed: true }).untracked, false);
  assert.equal(decideRedirect({ ...base, tokenStatus: "valid" }).untracked, false);
  // Still forwarded when the UA looks automated: a mislabelled person is never trapped.
  assert.equal(decideRedirect({ ...base, tokenStatus: "absent", isBot: true }).outcome, "redirect");
  assert.equal(untrackedProviderUrl("western-union"), "https://www.westernunion.com/");
  assert.equal(untrackedProviderUrl("remitly"), "https://www.remitly.com/");
  assert.equal(untrackedProviderUrl("taptap-send"), null);
  // The pressed mark never rides into a rendered Continue href.
  assert.ok(!reviewPath("western-union", "https://sendmoneycompare.com/go/western-union?from=USD&h=1&continue=1", "go").includes("h=1"));
});

test("during its term a sponsor's on-site click skips the review page; nothing else changes", () => {
  const click = (provider: string, tokenStatus: "valid" | "absent", day: string, isBot = false) =>
    decideRedirect({ provider, tokenStatus, isBot, day }).outcome;
  assert.equal(click("western-union", "valid", IN_TERM), "redirect");
  assert.equal(click("western-union", "valid", BEFORE), "interstitial");
  assert.equal(click("western-union", "valid", AFTER), "interstitial");
  // Tokenless hits keep the review page: that is what keeps crawlers out of Impact.
  assert.equal(click("western-union", "absent", IN_TERM), "interstitial");
  assert.equal(click("western-union", "absent", IN_TERM, true), "not_forwarded");
  assert.equal(click("remitly", "valid", IN_TERM), "interstitial");
});

test("the card runs on USD routes during the term, with the four priority routes labelled", () => {
  assert.equal(routeSponsorship("USD", "INR", IN_TERM)?.provider, "western-union");
  assert.equal(routeSponsorship("usd", "cop", IN_TERM)?.provider, "western-union");
  assert.equal(routeSponsorship("GBP", "INR", IN_TERM), undefined);
  // Canada too (owner, 2026-12-18): Western Union's Impact terms pay for US and CA customers.
  assert.equal(routeSponsorship("CAD", "INR", IN_TERM)?.provider, "western-union");
  assert.equal(routeSponsorship("USD", "INR", BEFORE), undefined);
  assert.equal(routeSponsorship("USD", "INR", AFTER), undefined);
  assert.equal(routeSponsorship("USD", "USD", IN_TERM), undefined);
  const wu = activeSponsorship("western-union", "2027-03-31")!;
  assert.ok(wu, "the last day of the term is inside it");
  for (const to of ["INR", "MXN", "GTQ", "PHP"]) assert.equal(routeTier(wu, "USD", to), "priority");
  assert.equal(routeTier(wu, "USD", "COP"), "other");
});

test("the card clears a quality bar: within 5% of the top payout, never row 1, never unpriced", async () => {
  const { qualifyingSponsorRow } = await import("../src/data/sponsorships");
  const row = (providerSlug: string, receiveAmount: number, extra: Record<string, unknown> = {}) => ({ providerSlug, receiveAmount, ...extra });
  const wu = "western-union";
  // 0.3% behind (USD→INR on 2026-12-18): runs.
  assert.equal(qualifyingSponsorRow([row("taptap-send", 92128), row("wise", 92000), row(wu, 91822)], wu)?.providerSlug, wu);
  // 14.7% behind (USD→UGX): does not run.
  assert.equal(qualifyingSponsorRow([row("xe", 3_700_000), row(wu, 3_156_000)], wu), undefined);
  // First in the list: the card would repeat row 1.
  assert.equal(qualifyingSponsorRow([row(wu, 100), row("wise", 99)], wu), undefined);
  // No fee published, or an indicative row: not a priced quote.
  assert.equal(qualifyingSponsorRow([row("wise", 100), row(wu, 99, { feeUnknown: true })], wu), undefined);
  assert.equal(qualifyingSponsorRow([row("wise", 100), row(wu, 99, { isIndicative: true })], wu), undefined);
});

test("the bar and route-less cards follow the visitor's country, only during a term", async () => {
  const { geoSponsorship, sponsoredCountries } = await import("../src/data/sponsorships");
  assert.equal(geoSponsorship("US", IN_TERM)?.provider, "western-union");
  assert.equal(geoSponsorship("ca", IN_TERM)?.provider, "western-union");
  assert.equal(geoSponsorship("GB", IN_TERM), undefined);
  assert.equal(geoSponsorship(null, IN_TERM), undefined);
  assert.equal(geoSponsorship("US", AFTER), undefined);
  assert.equal(sponsoredCountries(IN_TERM, true), "US CA");
  assert.equal(sponsoredCountries(AFTER, true), "");
});
