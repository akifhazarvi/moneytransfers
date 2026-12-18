import assert from "node:assert/strict";
import test from "node:test";
import { getGoUrl, getAffiliateUrl, trackedProviderHref, untrackedProviderUrl } from "../src/lib/affiliate";
import { decideRedirect, isOwnReferer, reviewPath } from "../src/lib/redirect-decision";
import { activeSponsorship, cardSponsorship, qualifyingSponsorRow, routeSponsorship, routeTier, sponsorOffer } from "../src/data/sponsorships";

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
    // No route at all (the bar and video for a reader whose country has no
    // mapped currency, the featured unit's main button): the root too.
    [undefined, undefined, "https://www.westernunion.com/"],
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

test("outside a sponsor's term, a Continue nobody pressed forwards to the plain site, never through the network link", () => {
  const base = { provider: "western-union", isBot: false, continued: true, day: AFTER } as const;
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

test("during its term every hit on the sponsor but a declared crawler goes straight to its network link", () => {
  const go = (provider: string, tokenStatus: "valid" | "absent" | "expired", day: string, isBot = false) =>
    decideRedirect({ provider, tokenStatus, isBot, day });
  // Owner, 2026-12-18: "make sure it's on every click or redirect". A tap
  // faster than the token fetch (most phone taps) used to land on the review page.
  for (const t of ["valid", "absent", "expired"] as const) {
    assert.deepEqual(go("western-union", t, IN_TERM), { outcome: "redirect", genuineClick: t === "valid", gated: false, untracked: false });
  }
  assert.equal(go("western-union", "absent", IN_TERM, true).outcome, "not_forwarded");
  assert.equal(go("western-union", "valid", IN_TERM, true).outcome, "redirect");
  // Every Continue on its review page uses the network link too.
  const cont = (tokenStatus: "valid" | "absent", isBot = false) =>
    decideRedirect({ provider: "western-union", tokenStatus, isBot, continued: true, day: IN_TERM });
  assert.equal(cont("absent").untracked, false);
  assert.equal(cont("valid").untracked, false);
  assert.equal(cont("absent", true).untracked, true);
  // Outside the term, and for every other provider, nothing changes.
  assert.equal(go("western-union", "valid", BEFORE).outcome, "interstitial");
  assert.equal(go("western-union", "absent", AFTER).outcome, "interstitial");
  assert.equal(go("remitly", "valid", IN_TERM).outcome, "interstitial");
  assert.equal(go("remitly", "absent", IN_TERM).outcome, "interstitial");
  assert.equal(go("taptap-send", "absent", IN_TERM).outcome, "redirect");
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

test("the route-less card runs only during a term, for every visitor", async () => {
  const { sponsoredCountries } = await import("../src/data/sponsorships");
  assert.equal(cardSponsorship("US", IN_TERM)?.provider, "western-union");
  assert.equal(cardSponsorship("ca", IN_TERM)?.provider, "western-union");
  assert.equal(cardSponsorship("GB", IN_TERM)?.provider, "western-union");
  assert.equal(cardSponsorship(null, IN_TERM)?.provider, "western-union");
  assert.equal(cardSponsorship("US", AFTER), undefined);
  assert.equal(cardSponsorship("GB", BEFORE), undefined);
  assert.equal(sponsoredCountries(IN_TERM, true), "US CA");
  assert.equal(sponsoredCountries(AFTER, true), "");
});

test("a click names its Impact creative: the video counts under 4095564, everything else under the text link", () => {
  assert.equal(getGoUrl("western-union", { sourceCurrency: "USD", clickref: "sponsor_western-union:video:us", ad: "4095564" }), "/go/western-union?from=USD&src=sponsor_western-union%3Avideo%3Aus&ad=4095564");
  assert.ok(getAffiliateUrl("western-union", { sourceCurrency: "USD", ad: "4095564" }).startsWith("https://westernunionfinancial.sjv.io/c/8475418/4095564/51756?"));
  assert.ok(getAffiliateUrl("western-union", { sourceCurrency: "USD" }).startsWith("https://westernunionfinancial.sjv.io/c/8475418/3869907/51756?"));
  // An id Impact did not give us keeps the default link.
  assert.ok(getAffiliateUrl("western-union", { ad: "999" }).startsWith("https://westernunionfinancial.sjv.io/c/8475418/3869907/51756"));
  const wu = activeSponsorship("western-union", IN_TERM)!;
  assert.equal(wu.impressionPixel?.replace("{ad}", wu.linkAd!), "https://westernunionfinancial.sjv.io/i/8475418/3869907/51756");
  assert.ok(wu.video?.src.startsWith("/sponsors/"), "the video is served from our own domain");
});

test("Western Union's $0 first-transfer offer is for US senders, counted under its own creative", () => {
  const wu = activeSponsorship("western-union", IN_TERM)!;
  assert.equal(sponsorOffer(wu, "USD")?.ad, "3957404");
  assert.equal(sponsorOffer(wu, "usd")?.ad, "3957404");
  // Its Canadian pages showed no such offer on 2026-12-18.
  assert.equal(sponsorOffer(wu, "CAD"), undefined);
  assert.equal(sponsorOffer(wu, null, "US")?.ad, "3957404");
  // Route-less, everyone sees it (everywhere "offer"), outside the US worded for US senders.
  assert.equal(sponsorOffer(wu, null, "CA")?.text, "US senders: $0 transfer fee on your first online transfer");
  assert.equal(sponsorOffer(wu, null, null)?.audience, "US senders");
  // A quote that already shows no fee (USD→INR) gets no fee offer; a fee, or an unknown one, does.
  assert.equal(sponsorOffer(wu, "USD", null, 0), undefined);
  assert.equal(sponsorOffer(wu, "USD", null, 1.99)?.ad, "3957404");
  assert.equal(sponsorOffer(wu, "USD", null, undefined)?.ad, "3957404");
  assert.match(wu.offer!.conditions, /Quick Collect/);
  assert.ok(getAffiliateUrl("western-union", { sourceCurrency: "USD", ad: "3957404" }).startsWith("https://westernunionfinancial.sjv.io/c/8475418/3957404/51756?"));
  // The terms link lands on the page that states the offer.
  assert.equal(getGoUrl("western-union", { clickref: "sponsor_western-union:bar:us:terms", ad: "3957404", page: "/us/en/home.html" }), "/go/western-union?src=sponsor_western-union%3Abar%3Aus%3Aterms&ad=3957404&page=%2Fus%2Fen%2Fhome.html");
  assert.equal(new URL(getAffiliateUrl("western-union", { page: "/us/en/home.html", ad: "3957404" })).searchParams.get("u"), "https://www.westernunion.com/us/en/home.html");
});

test("no one is held: every Western Union hit, from any country and any link, goes straight through the network", () => {
  const hit = (country: string | undefined, extra: Partial<Parameters<typeof decideRedirect>[0]> = {}) =>
    decideRedirect({ provider: "western-union", tokenStatus: "absent", isBot: false, day: IN_TERM, country, ...extra });
  // Owner, 2026-12-18 evening: "No one should be held". A bare /go hit from
  // outside the US and Canada, opened outside our pages, forwards too.
  assert.deepEqual(hit("VE"), { outcome: "redirect", genuineClick: false, gated: false, untracked: false });
  assert.equal(hit("PK").outcome, "redirect");
  assert.equal(hit("GB").outcome, "redirect");
  assert.equal(hit("US").outcome, "redirect");
  assert.equal(hit("ca").outcome, "redirect");
  assert.equal(hit(undefined).outcome, "redirect");
  assert.equal(hit("VE", { sameSite: true }).outcome, "redirect");
  // Our Send buttons are rel="noreferrer": an on-site click is known by its click stamp, not a Referer.
  assert.equal(hit("VE", { onSiteClick: true }).outcome, "redirect");
  assert.equal(hit("VE", { tokenStatus: "valid" }).outcome, "redirect");
  // Continue from the review page is a person's second click: through Impact, never the plain site.
  assert.deepEqual(hit("VE", { continued: true }), { outcome: "redirect", genuineClick: false, gated: false, untracked: false });
  // A self-declared crawler (its user agent says bot/crawler) is not a person and is not forwarded.
  assert.equal(hit("US", { isBot: true }).outcome, "not_forwarded");
  // TapTap pays far beyond the US and Canada: untouched.
  assert.equal(decideRedirect({ provider: "taptap-send", tokenStatus: "absent", isBot: false, day: IN_TERM, country: "VE" }).outcome, "redirect");
  // Outside the term Western Union is an ordinary provider again.
  assert.equal(hit("US", { day: AFTER }).outcome, "interstitial");

  assert.equal(isOwnReferer("https://sendmoneycompare.com/send-money/usa-to-india"), true);
  assert.equal(isOwnReferer("https://www.sendmoneycompare.com/"), true);
  assert.equal(isOwnReferer("https://sendmoneycompare.com.evil.example/"), false);
  assert.equal(isOwnReferer("https://chatgpt.com/"), false);
  assert.equal(isOwnReferer(""), false);
  assert.equal(isOwnReferer("not a url"), false);
});

test("TapTap keeps what it earns: the sponsor's card takes route slots only on its own currencies", () => {
  // Off the sponsor's currencies, TapTap's paid card on a priced route stays.
  assert.equal(routeSponsorship("GBP", "INR", IN_TERM), undefined);
  assert.equal(routeSponsorship("EUR", "NGN", IN_TERM), undefined);
  assert.equal(routeSponsorship("USD", "INR", IN_TERM)?.provider, "western-union");
  // When TapTap tops the list, it keeps row 1; WU's card sits beside it and reorders nothing.
  const rows = [
    { providerSlug: "taptap-send", receiveAmount: 92128 },
    { providerSlug: "paysend", receiveAmount: 92050 },
    { providerSlug: "western-union", receiveAmount: 91823 },
  ];
  const before = JSON.stringify(rows);
  assert.equal(qualifyingSponsorRow(rows, "western-union")?.providerSlug, "western-union");
  assert.equal(JSON.stringify(rows), before);
  // The sponsor at the top gets no card (it would repeat row 1); far below the top, none either.
  assert.equal(qualifyingSponsorRow([{ providerSlug: "western-union", receiveAmount: 100 }, { providerSlug: "taptap-send", receiveAmount: 99 }], "western-union"), undefined);
  assert.equal(qualifyingSponsorRow([{ providerSlug: "taptap-send", receiveAmount: 100 }, { providerSlug: "western-union", receiveAmount: 94 }], "western-union"), undefined);
  // An unranked or fee-unknown sponsor row never qualifies.
  assert.equal(qualifyingSponsorRow([{ providerSlug: "taptap-send", receiveAmount: 100 }, { providerSlug: "western-union", receiveAmount: 99, feeUnknown: true }], "western-union"), undefined);
});

test("the featured unit runs for every visitor during the term, on Western Union's own quotes within the quality bar", async () => {
  const { featuredSponsorship, sponsorRowWithinGap } = await import("../src/data/sponsorships");
  // No country in the call: the featured unit is the same for every visitor.
  assert.equal(featuredSponsorship(IN_TERM)?.provider, "western-union");
  assert.equal(featuredSponsorship(BEFORE), undefined);
  assert.equal(featuredSponsorship(AFTER), undefined);
  const wu = "western-union";
  // Leading a route is fine here (the unit sits beside no list); far below the top is not.
  assert.equal(sponsorRowWithinGap([{ providerSlug: wu, receiveAmount: 100 }, { providerSlug: "wise", receiveAmount: 99 }], wu)?.providerSlug, wu);
  assert.equal(sponsorRowWithinGap([{ providerSlug: "xe", receiveAmount: 100 }, { providerSlug: wu, receiveAmount: 95.5 }], wu)?.providerSlug, wu);
  assert.equal(sponsorRowWithinGap([{ providerSlug: "xe", receiveAmount: 100 }, { providerSlug: wu, receiveAmount: 94 }], wu), undefined);
  assert.equal(sponsorRowWithinGap([{ providerSlug: wu, receiveAmount: 100, isIndicative: true }, { providerSlug: "xe", receiveAmount: 90 }], wu), undefined);
  const { priorityRoutesText } = await import("../src/lib/sponsor-feature");
  assert.equal(priorityRoutesText(featuredSponsorship(IN_TERM)!), "from the US to India, Mexico, Guatemala and the Philippines");
});

test("the bar, the video, the route-less card and the offer run for every visitor", async () => {
  const { barSponsorship, videoSponsorship, runsEverywhere } = await import("../src/data/sponsorships");
  for (const country of ["US", "CA", "GB", "PK", "IN", "DE", null]) {
    assert.equal(barSponsorship(country, IN_TERM)?.provider, "western-union", `bar for ${country}`);
    assert.equal(videoSponsorship(country, IN_TERM)?.provider, "western-union", `video for ${country}`);
  }
  assert.equal(barSponsorship("GB", AFTER), undefined);
  assert.equal(videoSponsorship("GB", BEFORE), undefined);
  assert.equal(runsEverywhere("bar", IN_TERM), true);
  assert.equal(runsEverywhere("video", AFTER), false);
  assert.equal(runsEverywhere("card", IN_TERM), true);
  assert.equal(runsEverywhere("card", AFTER), false);
  // SponsorGeoSwap replaces TapTap's route-less card for every visitor.
  for (const country of ["US", "GB", "PK", null]) assert.equal(cardSponsorship(country, IN_TERM)?.provider, "western-union", `card for ${country}`);
  // The offer is Western Union's, for US senders: US visitors read it as WU
  // words it; everyone else reads first who it is for.
  const wu = barSponsorship("GB", IN_TERM)!;
  assert.equal(sponsorOffer(wu, null, "US")?.short, "$0 fee on your first transfer");
  assert.equal(sponsorOffer(wu, null, "US")?.audience, undefined);
  for (const country of ["GB", "PK", "CA", null]) {
    const o = sponsorOffer(wu, null, country);
    assert.ok(o?.text.startsWith("US senders: "), `offer for ${country}`);
    assert.equal(o?.audience, "US senders");
    assert.equal(o?.short, "$0 fee on your first transfer");
    assert.equal(o?.ad, "3957404");
    assert.match(o!.conditions, /from the US only/);
  }
  // On a priced route the sending currency decides, as before: a CAD route gets none.
  assert.equal(sponsorOffer(wu, "CAD", null), undefined);
  assert.equal(sponsorOffer(wu, "USD", null)?.short, "$0 fee on your first transfer");
  // A placement that already shows no fee leaves the offer out, everywhere.
  assert.equal(sponsorOffer(wu, null, "GB", 0), undefined);
});
