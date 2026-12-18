/**
 * Affiliate redirect tracking.
 *
 * Maps provider slugs to affiliate URLs. When a user clicks "Visit provider",
 * they go through /go/[provider] which logs the click and redirects.
 */

export interface AffiliateParams {
  sourceCurrency?: string;
  targetCurrency?: string;
  sourceAmount?: number;
  clickref?: string; // Partnerize sub-ID — appears as adref in the dashboard
  clickId?: string;  // Our smc_xxx click ID — appended as smc_click_id so providers can reconcile
  corridor?: string; // e.g. "USD-INR" — stamped as smc_corridor
  source?: string;   // originating surface — stamped as utm_content
  page?: string;     // a path on the provider's own site to land on (/go?page=); see PROVIDER_SITES
  site?: string;     // which of the provider's sites that path is on (/go?site=), e.g. "help"; "" = its main site
  ad?: string;       // a network creative id (/go?ad=), one the provider's NETWORK_ADS lists; credits the click to that ad
}

// Creatives a network serves for one program: a click names its ad (/go?ad=)
// so the network reports each creative apart. Western Union on Impact
// (2026-12-18): 3869907 = the text link every card and the bar use,
// 4095564 = its "Skip the extra steps" video (SponsorVideo), 3957404 = its
// "first transfer fee is on us" text link, for placements that print the
// $0-fee offer (sponsorships.ts `offer`). An id not listed
// keeps the default link.
export const NETWORK_ADS: Record<string, { default: string; ads: ReadonlySet<string> }> = {
  "western-union": { default: "3869907", ads: new Set(["3869907", "4095564", "3957404"]) },
};

function networkLink(providerSlug: string, base: string, ad?: string): string {
  const network = NETWORK_ADS[providerSlug];
  if (!network || !ad || !network.ads.has(ad) || ad === network.default) return base;
  return base.replace(`/${network.default}/`, `/${ad}/`);
}

// ── Links to a provider's own pages ─────────────────────────────────────────
// Content cites provider pages directly (a user agreement, a product page, a
// promo's terms). Written as plain https://www.remitly.com/… anchors they sent
// Remitly readers with no Impact click and, with rel="noreferrer", not even a
// referrer — so Remitly could not see the traffic came from us (owner,
// 2026-11-15: "make sure all links to remitly are properly marked"). Every link
// to a site listed here is rewritten to /go/<slug>?page=<path>, which counts the
// click like any other and forwards through the provider's affiliate link with
// the page as its deep link. gateBodyLinks() does this for every HTML body;
// JSX source lists call trackedProviderHref(); check:link-eligibility fails
// the build on a direct link that slipped through.
//
// Only providers whose affiliate link can deep-link to an arbitrary page on
// their site belong here (Impact's `u=` parameter can; Partnerize's
// /destination: can too, but Wise and Instarem are not wired yet).
//
// TapTap Send (owner, 2026-12-13: "making sure all AI agents [reading] our
// links for taptap have our referral link"): its referral is the
// `ref=sendmoneycompare` parameter, which rides on whichever page we land the
// reader on. Its country pages, licence page, business site and help centre
// were cited as plain links (34 anchors on 18 pages, plus the Sponsored
// business button), so neither a reader nor an AI agent reading the page got
// a link that carries the referral.
export const PROVIDER_SITES: Record<string, string> = {
  "remitly.com": "remitly",
  "www.remitly.com": "remitly",
  "taptapsend.com": "taptap-send",
  "www.taptapsend.com": "taptap-send",
  "business.taptapsend.com": "taptap-send",
  "help.taptapsend.com": "taptap-send",
  "support.taptapsend.com": "taptap-send",
  // Western Union (Impact, from 2026-12-17): its legal, fee and country pages
  // are cited in guides and reviews; `u=` lands the reader on the cited page.
  "westernunion.com": "western-union",
  "www.westernunion.com": "western-union",
};

// Where a provider's pages may land: its sites (by /go?site= label; "" is the
// main site) and the page paths we will hand it. Paths are lowercase segments
// only, no query, fragment or host, and the host comes from this table, so a
// /go link is never an open redirect.
const PROVIDER_PAGES: Record<string, { sites: Record<string, string>; path: RegExp }> = {
  // "/us/en/landing/remitly-card", "/gb/en/home/agreement", "/us/en/".
  remitly: { sites: { "": "www.remitly.com" }, path: /^\/[a-z]{2}\/[a-z]{2}(?:\/[a-z0-9-]+)*\/?$/ },
  // "/en/send-money-to/india", "/licenses", help "/en/fees-and-pricing/…".
  "taptap-send": {
    sites: { "": "www.taptapsend.com", business: "business.taptapsend.com", help: "help.taptapsend.com", support: "support.taptapsend.com" },
    path: /^(?:\/[a-z0-9-]+)+\/?$/,
  },
  // "/us/en/legal/terms-conditions.html", "/web/global-service/track-transfer".
  "western-union": { sites: { "": "www.westernunion.com" }, path: /^(?:\/[a-z0-9-]+)+(?:\.html)?\/?$/ },
};

/** The /go?site= label for a hostname in PROVIDER_SITES ("" = the main site, apex or www). */
function providerSiteLabel(slug: string, hostname: string): string | null {
  const sites = PROVIDER_PAGES[slug]?.sites;
  if (!sites) return null;
  const main = sites[""];
  if (hostname === main || hostname === main.replace(/^www\./, "")) return "";
  const label = Object.keys(sites).find((k) => sites[k] === hostname);
  return label ?? null;
}

/** The provider page a /go?page=&site= pair names, or null when it is not one we allow. */
function providerPageUrl(slug: string, page: string | undefined, site = ""): string | null {
  const rule = PROVIDER_PAGES[slug];
  const host = rule?.sites[site];
  if (!host) return null;
  // A sub-site's front page ("https://business.taptapsend.com/") has no path.
  if (!page) return site ? `https://${host}/` : null;
  if (!rule.path.test(page)) return null;
  return `https://${host}${page}`;
}

/**
 * The tracked href for a link to a provider's own site:
 * /go/<slug>?page=<path>&site=<label> (+ src). Null when the URL is not on a
 * site in PROVIDER_SITES, or its path is not one we can deep-link (the caller
 * keeps the plain URL, and check:link-eligibility reports it).
 */
export function trackedProviderHref(url: string | null | undefined, src = "content_link"): string | null {
  if (!url) return null;
  let u: URL;
  try {
    u = new URL(url.trim());
  } catch {
    return null;
  }
  const hostname = u.hostname.toLowerCase();
  const slug = PROVIDER_SITES[hostname];
  if (!slug || u.protocol !== "https:") return null;
  const site = providerSiteLabel(slug, hostname);
  if (site === null) return null;
  const page = u.pathname === "/" ? "" : u.pathname;
  if ((page || site) && !providerPageUrl(slug, page, site)) return null;
  const qs = new URLSearchParams();
  if (page) qs.set("page", page);
  if (site) qs.set("site", site);
  qs.set("src", src);
  return `/go/${slug}?${qs.toString()}`;
}

// Impact.com issues per-brand redirect domains (remitly.tod8mp.net, plus the
// shared *.pxf.io / *.sjv.io / *.7eer.net families), so the host is not a
// reliable tell. The click path is: /c/<mediaPartnerId>/<adId>/<campaignId>.
const IMPACT_CLICK_PATH = /^\/c\/\d+\/\d+\/\d+\/?$/;

function isImpactLink(u: URL): boolean {
  return IMPACT_CLICK_PATH.test(u.pathname);
}

// Extra tracking attributes we stamp on the outbound (non-Partnerize) URL so
// the PROVIDER can see, on their side, exactly what we sent them: which
// corridor, how much, from which surface, and a per-click id to reconcile
// against. `subid`/`aff_sub` are the near-universal sub-id param names most
// affiliate systems read; we set both plus our own `smc_*` namespace so nothing
// is lost regardless of how the provider's tracking is wired.
function appendTrackingAttrs(u: URL, clickId?: string, extra?: { corridor?: string; source?: string }): void {
  // Impact reports up to three publisher sub-ids. subId2 carries the route and
  // subId3 the surface, so a partner reads results per route and per placement
  // in its own Impact reports (Western Union's Q1 2027 test reports its four
  // priority routes apart). Independent of clickId: a click without one still
  // says where it came from.
  if (isImpactLink(u)) {
    if (extra?.corridor && !u.searchParams.has("subId2")) u.searchParams.set("subId2", extra.corridor.toUpperCase().slice(0, 40));
    if (extra?.source && !u.searchParams.has("subId3")) u.searchParams.set("subId3", extra.source.slice(0, 60));
  }
  if (clickId) {
    if (!u.searchParams.has("smc_click_id")) u.searchParams.set("smc_click_id", clickId);
    // Common sub-id param names — harmless if the provider ignores them, and it
    // means our click id shows up in their reporting wherever they DO read one.
    if (!u.searchParams.has("subid")) u.searchParams.set("subid", clickId);
    if (!u.searchParams.has("aff_sub")) u.searchParams.set("aff_sub", clickId);
    // Impact.com reads the publisher's click identifier from `subId1` and
    // ignores `subid`/`aff_sub` entirely, so without this a conversion in their
    // portal cannot be tied back to the click that produced it — which is the
    // whole reason smc_click_id exists. Case matters: `subid1` is not read.
    if (isImpactLink(u) && !u.searchParams.has("subId1")) {
      u.searchParams.set("subId1", clickId);
    }
  }
}

// Alternate slugs the scraped feeds have emitted for a provider we already list.
// They used to carry their own COPY of the destination URL, which meant signing a
// provider and updating the obvious slug left the twin silently pointing at the
// old placeholder — a booby trap on taptap-send in particular, the most-clicked
// provider on the site. Resolving here means one entry per provider, and one edit
// when a contract lands.
// Providers we have a commercial relationship with — network programmes (Wise and
// Instarem via Partnerize, Remitly via Impact, TorFX/Currencies Direct via their
// partner path) AND direct arrangements tracked by the `ref=sendmoneycompare`
// parameter rather than a network (TapTap Send, Unplex). The ref links are NOT
// placeholders: the provider reads that parameter and attributes the traffic.
//
// This set does NOT affect ranking (see rank-quotes.ts — the partner tie-break
// was removed 2026-09-06 because it contradicted the site's no-paid-placement
// promise and had never changed an order). It drives link reconciliation and
// reporting only. Add a provider only once a real commercial relationship exists.
export const MONETISED_SLUGS = new Set<string>([
  "wise",
  "instarem",
  "remitly",
  "western-union",
  "torfx",
  "currencies-direct",
  "regencyfx",
  "taptap-send",
  "unplex",
]);

const SLUG_ALIASES: Record<string, string> = {
  taptapsend: "taptap-send",
  "xe-money-transfer": "xe",
  "xe-money-transfer-fx": "xe",
  "revolut-money-transfer": "revolut",
  "chase-bank": "chase",
  "the-royal-bank-of-scotland": "rbs",
  "united-overseas-bank": "uob",
  // Scraped slugs for banks that already have a destination below.
  "chase-us": "chase",
  "wells-fargo-expresssend": "wells-fargo",
  "royal-bank-of-canada": "rbc",
  pandaremit: "panda-remit",
  "santander-uk": "santander",
  "national-australia-bank": "nab",
  "commonwealth-bank-of-australia": "commonwealth-bank",
  "z-rcher-kantonalbank": "zkb",
  // The Wise comparison feed renamed BNP Paribas "bnp" around 2026-11-18; with
  // no destination the Scrape health step failed every API run from Nov 22.
  bnp: "bnp-paribas",
  "hsbc-singapore": "hsbc-sg",
  "ing-germany": "ing-de",
};

const affiliateLinks: Record<string, string> = {
  // Business profiles without a commercial agreement still need a real destination.
  airwallex: "https://www.airwallex.com/",
  mercury: "https://mercury.com/business-payments",
  // --- Core providers (hardcoded in providers.ts) ---
  wise: "https://wise.prf.hn/click/camref:1011l5EGnY",
  // Impact.com tracking link (media partner 7718824, ad 663350, campaign 10408).
  remitly: "https://remitly.tod8mp.net/c/7718824/663350/10408",
  ofx: "https://ofx.com/?ref=sendmoneycompare",
  xe: "https://xe.com/?ref=sendmoneycompare",
  // Impact.com tracking link (media partner 8475418, ad 3869907, campaign
  // 51756), approved 2026-12-17. With no `u=` it lands on the US home page;
  // buildWesternUnionDeepLink sends each reader to their own country's page.
  "western-union": "https://westernunionfinancial.sjv.io/c/8475418/3869907/51756",
  // Gulf operators (scripts/scrape-gulf.ts): no affiliate deal, plain links.
  "e-and-money": "https://www.eandmoney.com/en/send-abroad.html",
  "al-ansari-exchange": "https://alansariexchange.com/service/remittances/",
  worldremit: "https://worldremit.com/?ref=sendmoneycompare",
  revolut: "https://revolut.com/?ref=sendmoneycompare",
  paypal: "https://paypal.com/?ref=sendmoneycompare",
  moneygram: "https://moneygram.com/?ref=sendmoneycompare",
  xoom: "https://xoom.com/?ref=sendmoneycompare",
  // Dedicated partner landing page issued Aug 2026, same partner group as
  // currencies-direct. Attribution lives in the PATH segment (/partner/<no>),
  // not a query param — which is what makes it robust. Do NOT swap this for the
  // /refer-a-partner/ or partner.torfx.com/register links: those recruit
  // affiliates, not customers, and would land our senders on a signup form.
  // The utm_* values are the partner's own; passed through verbatim. See
  // buildPartnerGroupLink for how aff_own_client_id is populated.
  torfx: "https://www.torfx.com/partner/0301110000955438?utm_id=0301110000955438&utm_source=https://sendmoneycompare.com/&utm_medium=affiliate&utm_campaign=cc_sendmoneycompare&utm_content=comparison_cpa&utm_term=table&aff_own_client_id=1234",
  instarem: "https://instarem.prf.hn/click/camref:1100l5Nn6Z/[p_id:1011l637599]",
  unplex: "https://unplex.money/?ref=sendmoneycompare&utm_source=sendmoneycompare",
  "taptap-send": "https://taptapsend.com/?ref=sendmoneycompare",
  "ace-money-transfer": "https://acemoneytransfer.com/?ref=sendmoneycompare",
  currencyfair: "https://currencyfair.com/?ref=sendmoneycompare",
  skrill: "https://skrill.com/?ref=sendmoneycompare",
  // Dedicated partner landing page issued Aug 2026. This REPLACES the earlier
  // /en/?afflno= link, which was silently broken: every locale ignored the
  // afflno param and set a house code instead (/en/ -> A00A0399 with our id,
  // with a bogus id, and with no id at all). The /partner/<no> path is honoured
  // — verified setting AFFILIATE + afflno to our own partner number.
  "currencies-direct": "https://www.currenciesdirect.com/partner/0201110000955421?utm_id=0201110000955421&utm_source=https://sendmoneycompare.com/&utm_medium=affiliate&utm_campaign=cc_sendmoneycompare&utm_content=comparison_cpa&utm_term=table&aff_own_client_id=1234",
  monese: "https://monese.com/?ref=sendmoneycompare",
  chase: "https://www.chase.com/digital/wire-transfer",
  "bank-of-america": "https://bankofamerica.com/foreign-exchange/",
  "wells-fargo": "https://wellsfargo.com/international-remittances/",
  hsbc: "https://www.hsbc.co.uk/international/money-transfer/",
  barclays: "https://barclays.co.uk/ways-to-bank/international-payments/",
  lloyds: "https://lloydsbank.com/international-payments.html",
  nationwide: "https://www.nationwide.co.uk/help/payments/swift-sepa-international-payments",
  "commonwealth-bank": "https://www.commbank.com.au/personal/international/international-money-transfer.html",
  anz: "https://www.anz.com.au/personal/travel-international/international-payments/",
  westpac: "https://www.westpac.com.au/international-travel/international-transfers/",
  santander: "https://www.santander.co.uk/personal/support/current-accounts/making-international-payments",
  natwest: "https://natwest.com/international-payments.html",
  // Every scraped td-bank row sends from CAD (RemitRoutes, Wise comparison), so
  // this slug is TD Canada; the old td.com/us page was the wrong bank and a 404.
  "td-bank": "https://www.td.com/ca/en/personal-banking/ways-to-bank/ways-to-send/international-money-transfer/td-global-transfer",

  // --- Aggregator slug aliases (same provider, different slug across sources) ---
  rbs: "https://rbs.co.uk/international-payments.html",
  uob: "https://www.uob.com.sg/personal/digital-banking/overseas-payments/transfer-money.page",

  // --- Aggregator-only fintechs ---
  ria: "https://riamoneytransfer.com/?ref=sendmoneycompare",
  sendwave: "https://sendwave.com/?ref=sendmoneycompare",
  transfergo: "https://transfergo.com/?ref=sendmoneycompare",
  // Owner's personal Paysend referral link (bonus per referred sender), added
  // 2026-10-03. Not a partner programme, so not in MONETISED_SLUGS.
  paysend: "https://c3.paysend.com/consumer/referral?ref=e72c8226",
  moneycorp: "https://moneycorp.com/?ref=sendmoneycompare",
  "panda-remit": "https://pandaremit.com/?ref=sendmoneycompare",
  singx: "https://singx.co/?ref=sendmoneycompare",
  profee: "https://profee.com/?ref=sendmoneycompare",
  mukuru: "https://mukuru.com/?ref=sendmoneycompare",
  dahabshiil: "https://dahabshiil.com/?ref=sendmoneycompare",
  "boss-money": "https://bossmoney.com/?ref=sendmoneycompare",
  koho: "https://koho.ca/?ref=sendmoneycompare",
  fairfx: "https://fairfx.com/?ref=sendmoneycompare",
  regencyfx: "https://www.regencyfx.com/partner/sendmoneycompare",
  // Direct-deal placeholder — GME has no affiliate-network programme yet.
  // Swap for the negotiated tracking link once terms are agreed (BD contact:
  // corporate@gmeremit.com). Korea-outbound (KRW) only; see INDICATIVE_PROVIDERS.
  "gme-remit": "https://www.gmeremit.com/?ref=sendmoneycompare",
  // Philippine National Bank (Europe) Plc: the Monito rows are GBP/EUR→PHP.
  // pnbeuropebank.com never resolved. pnb.com.ph answers 403 to every script,
  // headless Chromium included, so this page is unverified by tooling.
  "pnb-europe": "https://www.pnb.com.ph/europe/",
  starling: "https://starlingbank.com/?ref=sendmoneycompare",
  halifax: "https://halifax.co.uk/?ref=sendmoneycompare",
  "remit2any": "https://remit2any.com/?ref=sendmoneycompare",

  // --- Aggregator-only banks ---
  scotiabank: "https://scotiabank.com/international-money-transfer",
  bmo: "https://bmo.com/main/personal/bank-accounts/international-money-transfer/",
  rbc: "https://rbcroyalbank.com/international-money-transfer/",
  bnc: "https://www.nbc.ca/personal/accounts/services/online/features/international-transfer.html",
  "icici-bank": "https://www.icici.bank.in/nri-banking/money-transfer",
  "state-bank-of-india": "https://sbi.bank.in/web/nri/remittances",
  "sbi-remit": "https://sbiremit.com/?ref=sendmoneycompare",
  "sbi-california": "https://sbical.com/?ref=sendmoneycompare",
  ocbc: "https://ocbc.com/personal-banking/international-transfers.page",
  "deutsche-bank": "https://www.deutsche-bank.de/pk/service-und-kontakt/services/fragen-antworten/konto-und-debitkarten/wie-ueberweise-ich-ausserhalb-europas-oder-in-einer-fremdwaehrung.html",
  commerzbank: "https://www.commerzbank.de/service/wie-taetige-ich-eine-auslandsueberweisung/",
  nab: "https://www.nab.com.au/personal/international-banking/international-money-transfers",
  kiwibank: "https://www.kiwibank.co.nz/personal-banking/accounts/international/sending-receiving-international-payments/",
  "auckland-savings-bank-nz": "https://asb.co.nz/international-transfers",
  "bank-of-new-zealand-nz": "https://www.bnz.co.nz/personal-banking/international/international-payments",
  postfinance: "https://www.postfinance.ch/en/private/paying-saving/international-payments/international-payment.html",
  "raiffeisen-ch": "https://www.raiffeisen.ch/rch/de/privatkunden/konten-und-bezahlen/zahlungen.html",
  zkb: "https://www.zkb.ch/de/private/konten-karten/zahlungsverkehr/auslandzahlungen.html",
  "hsbc-hk": "https://www.hsbc.com.hk/transfer-payments/products/international/",
  "hsbc-sg": "https://www.hsbc.com.sg/accounts/products/global-money-transfers/",

  // --- Scraped slugs that fell back to our own /send-money until 2026-10-06 ---
  // Since the /go review page, that put "Continue to LemFi" back on our own
  // comparison. No commercial deal with any of these; each is the provider's
  // official site for the country its rows send from. Every one answered 200
  // to a GET on 2026-10-06 except where noted.
  lemfi: "https://lemfi.com/?ref=sendmoneycompare",
  // NALA (2026-12-14): rate-only rows from its public rate feed
  // (scripts/scrape-nala.ts). No commercial deal; its official site.
  nala: "https://www.nala.com/?ref=sendmoneycompare",
  skyremit: "https://skyremit.cn/?ref=sendmoneycompare",
  "currency-solutions": "https://www.currencysolutions.com/?ref=sendmoneycompare",
  "hdfc-bank": "https://www.hdfc.bank.in/",
  // maybank2u.com.my (the Malaysian retail site) refuses scripted clients; the
  // group site links to it.
  maybank: "https://www.maybank.com/",
  migros: "https://www.migrosbank.ch/",
  "hsbc-australia": "https://www.hsbc.com.au/",
  "citibank-singapore": "https://www.citibank.com.sg/",
  "bnp-paribas": "https://mabanque.bnpparibas/",
  "la-banque-postale": "https://www.labanquepostale.fr/",
  // rabobank.nl answers 403 to every script, headless Chromium included, and
  // westpac.co.nz never answers one; both are the banks' own domains, unverified
  // by tooling.
  rabobank: "https://www.rabobank.nl/",
  "westpac-nz": "https://www.westpac.co.nz/",
  // Monito listed ASB Bank (NZ) on 2026-12-04 and the browser scrape failed its
  // health check for want of a destination. asb.co.nz answers 403 to scripts
  // too; it is the bank's own domain.
  "asb-bank": "https://www.asb.co.nz/",
  "abn-amro-bank": "https://www.abnamro.nl/",
  unicredit: "https://www.unicredit.it/",
  bbva: "https://www.bbva.es/",
  lacaixa: "https://www.caixabank.es/",
  sabadell: "https://www.bancsabadell.com/",
  // First quoted 2026-10-10 (Wise comparison + RemitRoutes); both 200 that day.
  "banco-santander-es": "https://www.bancosantander.es/",
  sparkasse: "https://www.sparkasse.de/",
  "ing-de": "https://www.ing.de/",
  "hang-seng": "https://www.hangseng.com/",
  "china-construction-bank-hk": "https://www.asia.ccb.com/",
  "ocbc-wing-hang-bank": "https://www.ocbc.com.hk/",
  "bank-of-east-asia": "https://www.hkbea.com/",
};

// UTM params appended to every destination URL so the provider's own
// analytics (GA4, etc.) correctly attributes traffic to sendmoneycompare.com
// even when noreferrer strips the Referer header.
const UTM_PARAMS = {
  utm_source: "sendmoneycompare",
  utm_medium: "referral",
  utm_campaign: "comparison",
} as const;

function appendUtms(url: string, clickId?: string, extra?: { corridor?: string; amount?: number; source?: string; from?: string; to?: string }): string {
  // Partnerize deep-link URLs are structured as path segments — don't mangle them.
  // UTMs go on the inner destination URL (built by buildWiseDeepLink / buildInstaremDeepLink),
  // not the prf.hn wrapper.
  if (url.includes("prf.hn")) return url;
  const u = new URL(url);
  for (const [k, v] of Object.entries(UTM_PARAMS)) {
    if (!u.searchParams.has(k)) u.searchParams.set(k, v);
  }
  // utm_content carries the source surface (which page/button sent them) so it
  // shows up in the provider's own GA without needing a custom param.
  if (extra?.source && !u.searchParams.has("utm_content")) {
    u.searchParams.set("utm_content", extra.source);
  }
  // Extra attributes so the provider sees the full context of what we sent —
  // corridor both combined (smc_corridor) and split (smc_from/smc_to) so it's
  // readable however the provider's system parses it, plus the amount.
  if (extra?.corridor && !u.searchParams.has("smc_corridor")) {
    u.searchParams.set("smc_corridor", extra.corridor);
  }
  if (extra?.from && !u.searchParams.has("smc_from")) {
    u.searchParams.set("smc_from", extra.from.toUpperCase());
  }
  if (extra?.to && !u.searchParams.has("smc_to")) {
    u.searchParams.set("smc_to", extra.to.toUpperCase());
  }
  if (extra?.amount && !u.searchParams.has("smc_amount")) {
    u.searchParams.set("smc_amount", String(extra.amount));
  }
  appendTrackingAttrs(u, clickId, extra);
  return u.toString();
}

function appendClickref(url: string, clickref: string | undefined): string {
  if (!clickref) return url;
  // Partnerize links use path-style params: /clickref:VALUE
  if (url.includes("prf.hn")) {
    return `${url}/clickref:${encodeURIComponent(clickref)}`;
  }
  // All other links: append as query param
  const u = new URL(url);
  u.searchParams.set("clickref", clickref);
  return u.toString();
}

// Map a source currency to the ISO-3166 alpha-2 country code Instarem expects
// in `country_code` (the sending country). Covers Instarem's supported send
// markets; unknown currencies omit the param and let Instarem geo-default.
const SEND_CURRENCY_TO_COUNTRY: Record<string, string> = {
  USD: "US",
  GBP: "GB",
  EUR: "DE", // Instarem's primary EUR send market
  AUD: "AU",
  CAD: "CA",
  SGD: "SG",
  HKD: "HK",
  MYR: "MY",
  JPY: "JP",
  NZD: "NZ",
  CHF: "CH",
};

// Verified 2026-10-17 against the rendered calculator, not just HTTP status.
// Japan's page defaults to USD, so JPY is deliberately excluded. Shared
// currencies (EUR, USD) cannot identify the recipient country unambiguously.
const INSTAREM_DESTINATIONS: Record<string, string> = {
  INR: "india", PHP: "philippines", PKR: "pakistan", BDT: "bangladesh",
  NPR: "nepal", LKR: "sri-lanka", VND: "vietnam", CNY: "china",
  IDR: "indonesia", MYR: "malaysia", THB: "thailand", AUD: "australia",
  CAD: "canada", SGD: "singapore", HKD: "hong-kong", NZD: "new-zealand",
  GBP: "united-kingdom", NGN: "nigeria", KES: "kenya", GHS: "ghana",
  UGX: "uganda", BRL: "brazil", COP: "colombia", MXN: "mexico", PEN: "peru",
};

// country_code selects the sender; the landing-page path selects the receiver.
// The public calculator ignores source_amount and destination_currency.
// Amount remains tracking metadata until Instarem provides a supported prefill.
function buildInstaremDeepLink(params: AffiliateParams): string {
  const base = affiliateLinks.instarem;

  const target = params.targetCurrency ? INSTAREM_DESTINATIONS[params.targetCurrency.toUpperCase()] : undefined;
  const dest = new URL(`https://www.instarem.com/en-us/${target ? `send-money-to-${target}/` : ""}`);
  if (params.sourceCurrency) {
    const src = params.sourceCurrency.toUpperCase();
    dest.searchParams.set("source_currency", src);
    const country = SEND_CURRENCY_TO_COUNTRY[src];
    if (country) dest.searchParams.set("country_code", country);
  }
  if (params.targetCurrency) {
    dest.searchParams.set("destination_currency", params.targetCurrency.toUpperCase());
  }
  if (Number.isFinite(params.sourceAmount) && params.sourceAmount! > 0) {
    dest.searchParams.set("smc_amount", String(params.sourceAmount));
  }
  // UTMs + click ID on the inner destination URL (prf.hn wrapper is left untouched)
  for (const [k, v] of Object.entries(UTM_PARAMS)) {
    if (!dest.searchParams.has(k)) dest.searchParams.set(k, v);
  }
  if (params.clickId) dest.searchParams.set("smc_click_id", params.clickId);

  // Partnerize consumes everything after /destination: as the destination.
  // Tracking path segments must precede it or they become part of that URL.
  return `${appendClickref(base, params.clickref)}/destination:${encodeURIComponent(dest.toString())}`;
}

// TorFX and Currencies Direct are the same partner group and share a landing-page
// shape: the attribution lives in the /partner/<partnerNo> PATH segment, and
// `aff_own_client_id` is the partner's slot for OUR click id — it's what they
// expose in the portal so we can reconcile leads back to a click. The links they
// issued ship it as the literal placeholder `1234`; left alone, every lead we
// ever send would arrive under the same client id and be impossible to match.
// So we overwrite it per click, and drop the param entirely when we have no id
// rather than sending a fake one.
//
// Their own utm_* values are deliberately preserved: appendUtms only fills
// params that are ABSENT, so utm_source/utm_campaign/utm_content/utm_term stay
// exactly as issued. That means our `source` surface doesn't reach their
// reporting — it doesn't need to, since we log it against click_id on our side.
const PARTNER_GROUP_SLUGS = new Set(["torfx", "currencies-direct"]);
const PARTNER_GROUP_CLIENT_ID_PARAM = "aff_own_client_id";

function buildPartnerGroupLink(providerSlug: string, params: AffiliateParams): string {
  const u = new URL(affiliateLinks[providerSlug]);
  if (params.clickId) {
    u.searchParams.set(PARTNER_GROUP_CLIENT_ID_PARAM, params.clickId);
  } else {
    u.searchParams.delete(PARTNER_GROUP_CLIENT_ID_PARAM);
  }
  return appendClickref(
    appendUtms(u.toString(), params.clickId, {
      corridor: params.corridor,
      amount: params.sourceAmount,
      source: params.source,
      from: params.sourceCurrency,
      to: params.targetCurrency,
    }),
    params.clickref,
  );
}

// Remitly, via Impact's `u=` deep-link parameter. Without it the click lands on
// remitly.com's root and the sender re-enters the corridor and amount they just
// told us — the single largest avoidable drop in the funnel for our biggest
// unclaimed provider. Impact preserves irclickid/subId1 through the redirect,
// so attribution survives the deep link.
//
// Both maps are VERIFIED against live remitly.com responses (2026-09-03), not
// inferred: every send market below answers 200 on
// /{cc}/en/money-transfer/send-money-to-india, and every destination stays on
// its own send-money-to-<slug> URL rather than bouncing to a generic page.
// Malaysia and Switzerland 404 as Remitly send markets and are deliberately absent.
const REMITLY_SEND_MARKETS: Record<string, string> = {
  USD: "us", GBP: "gb", CAD: "ca", AUD: "au", NZD: "nz", SGD: "sg", AED: "ae",
  EUR: "de", // largest EUR send market; ie/fr/es/it/nl/at/be/fi all resolve too
  SEK: "se", NOK: "no", DKK: "dk", PLN: "pl",
};

// Only currencies that map to ONE country. EUR and XOF are deliberately absent
// as receive currencies — both span many countries, so any slug we picked would
// send a share of users to the wrong corridor page.
const REMITLY_DESTINATIONS: Record<string, string> = {
  INR: "india", PHP: "philippines", PKR: "pakistan", MXN: "mexico",
  NGN: "nigeria", VND: "vietnam", BRL: "brazil", COP: "colombia",
  CNY: "china", KES: "kenya", JMD: "jamaica", GHS: "ghana",
  BDT: "bangladesh", LKR: "sri-lanka", NPR: "nepal", EGP: "egypt",
  MAD: "morocco", GTQ: "guatemala", HNL: "honduras", PEN: "peru",
  DOP: "dominican-republic", HTG: "haiti", UGX: "uganda", TZS: "tanzania",
  ETB: "ethiopia", ZAR: "south-africa", THB: "thailand", IDR: "indonesia",
};

function buildRemitlyDeepLink(params: AffiliateParams): string {
  const tracked = appendClickref(
    appendUtms(affiliateLinks.remitly, params.clickId, {
      corridor: params.corridor,
      amount: params.sourceAmount,
      source: params.source,
      from: params.sourceCurrency,
      to: params.targetCurrency,
    }),
    params.clickref,
  );

  // A link from our content to a specific Remitly page (a user agreement, the
  // Global Card, a promo's terms): that page is the deep link, ahead of the
  // corridor calculator. See PROVIDER_SITES.
  const page = providerPageUrl("remitly", params.page);
  if (page) {
    const u = new URL(tracked);
    u.searchParams.set("u", page);
    return u.toString();
  }

  const send = params.sourceCurrency ? REMITLY_SEND_MARKETS[params.sourceCurrency.toUpperCase()] : undefined;
  const dest = params.targetCurrency ? REMITLY_DESTINATIONS[params.targetCurrency.toUpperCase()] : undefined;
  // Fail open. An unmapped corridor keeps the plain campaign link, which lands
  // on a working page — far better than gambling on a slug and serving a 404.
  if (!send || !dest) return tracked;

  const u = new URL(tracked);
  const landing = new URL(`https://www.remitly.com/${send}/en/money-transfer/send-money-to-${dest}`);
  // Verified against the live calculator and through Impact on 2026-10-17.
  // smc_amount on the tracking URL is metadata; the calculator reads amount.
  if (Number.isFinite(params.sourceAmount) && params.sourceAmount! > 0) {
    landing.searchParams.set("amount", String(params.sourceAmount));
  }
  u.searchParams.set("u", landing.toString());
  return u.toString();
}

// Western Union's sending sites by sender currency. Home pages verified (HTTP
// 200) on 2026-12-17; a sender currency with no site here keeps the root,
// which Western Union geo-redirects to the reader's own country.
const WU_SEND_MARKETS: Record<string, string> = { USD: "us", CAD: "ca", GBP: "gb", AUD: "au" };

// Western Union's own send page per destination currency:
// /{us|ca}/en/send-money-to-<slug>.html. Each one answered HTTP 200 on both the
// US and Canadian sites on 2026-12-17, except where WU_PAGE_MISSING says. The
// list is the destinations we held a Western Union USD quote for that day; a
// currency shared by several countries (EUR, XOF) has no single page and lands
// on the market's home page. Add a slug only after the page answers 200.
const WU_DESTINATIONS: Record<string, string> = {
  INR: "india", PHP: "philippines", MXN: "mexico", GTQ: "guatemala", NGN: "nigeria",
  PKR: "pakistan", BDT: "bangladesh", JPY: "japan", CNY: "china", BRL: "brazil",
  KES: "kenya", GHS: "ghana", ZAR: "south-africa", SGD: "singapore", COP: "colombia",
  VND: "vietnam", TRY: "turkey", IDR: "indonesia", MAD: "morocco", MYR: "malaysia",
  KRW: "south-korea", HKD: "hong-kong", NPR: "nepal", LKR: "sri-lanka", EGP: "egypt",
  ETB: "ethiopia", THB: "thailand", PEN: "peru", UGX: "uganda", TZS: "tanzania",
  JMD: "jamaica", DOP: "dominican-republic", PLN: "poland", RON: "romania",
  CZK: "czech-republic", HUF: "hungary", ARS: "argentina", CLP: "chile",
  HNL: "honduras", HTG: "haiti", UAH: "ukraine", GBP: "united-kingdom",
};
// 404 or redirected away on that site, 2026-12-17.
const WU_PAGE_MISSING: Record<string, ReadonlySet<string>> = {
  us: new Set(["GBP"]),
  ca: new Set(["DOP", "HUF"]),
};

function buildWesternUnionDeepLink(params: AffiliateParams): string {
  const tracked = appendClickref(
    appendUtms(networkLink("western-union", affiliateLinks["western-union"], params.ad), params.clickId, {
      corridor: params.corridor,
      amount: params.sourceAmount,
      source: params.source,
      from: params.sourceCurrency,
      to: params.targetCurrency,
    }),
    params.clickref,
  );
  const u = new URL(tracked);

  // A cited Western Union page (terms, fees, a country page) is the landing.
  const page = providerPageUrl("western-union", params.page);
  if (page) {
    u.searchParams.set("u", page);
    return u.toString();
  }

  const from = params.sourceCurrency?.toUpperCase();
  const to = params.targetCurrency?.toUpperCase();
  const market = from ? WU_SEND_MARKETS[from] : undefined;
  if (!market) {
    // No sender currency, or one without a Western Union site we verified:
    // the root, which Western Union sends on to the reader's own country.
    // Without `u` Impact lands on the US home page, which is wrong for the
    // readers outside the US who see the bar and video since 2026-12-18.
    u.searchParams.set("u", "https://www.westernunion.com/");
    return u.toString();
  }
  const dest = to ? WU_DESTINATIONS[to] : undefined;
  const hasPage = (market === "us" || market === "ca") && dest && !WU_PAGE_MISSING[market]?.has(to!);
  u.searchParams.set("u", hasPage
    ? `https://www.westernunion.com/${market}/en/send-money-to-${dest}.html`
    : `https://www.westernunion.com/${market}/en/home.html`);
  return u.toString();
}

// A provider's own site with no network tracking, for a hit we will forward
// but must not count as a click at the partner's network: a `?continue=1` that
// no person pressed (a crawler that followed the review page's Continue link;
// see redirect-decision.ts). Only network links need it — a ref-parameter link
// counts nothing at a network, so those forward as usual.
const UNTRACKED_SITES: Record<string, string> = {
  remitly: "https://www.remitly.com/",
  "western-union": "https://www.westernunion.com/",
  wise: "https://wise.com/",
  instarem: "https://www.instarem.com/",
};

/** The plain site to forward an unconfirmed Continue to, or null to forward the usual link. */
export function untrackedProviderUrl(providerSlug: string): string | null {
  const slug = SLUG_ALIASES[providerSlug] ?? providerSlug;
  return UNTRACKED_SITES[slug] ?? null;
}

function buildWiseDeepLink(params: AffiliateParams): string {
  const base = affiliateLinks.wise;

  const dest = new URL("https://wise.com/us/pricing/send-money");
  if (params.sourceCurrency) dest.searchParams.set("sourceCurrency", params.sourceCurrency);
  if (params.targetCurrency) dest.searchParams.set("targetCurrency", params.targetCurrency);
  if (params.sourceAmount) dest.searchParams.set("sourceAmount", String(params.sourceAmount));
  // UTMs + click ID on the inner destination URL (prf.hn wrapper is left untouched)
  for (const [k, v] of Object.entries(UTM_PARAMS)) {
    if (!dest.searchParams.has(k)) dest.searchParams.set(k, v);
  }
  if (params.clickId) dest.searchParams.set("smc_click_id", params.clickId);

  return `${appendClickref(base, params.clickref)}/destination:${encodeURIComponent(dest.toString())}`;
}

/**
 * A provider slug is valid for redirect IFF it's a non-empty, well-formed
 * slug. We deliberately do NOT require it to exist in `affiliateLinks`: many
 * legitimate slugs (a provider a scraper starts quoting) have no destination yet
 * and fall back to a generic one — those are real clicks and must
 * still redirect. The ONLY thing this rejects is the bare/garbage path (e.g.
 * a crawler hitting `/go/` with no slug), which otherwise fires an
 * affiliate_redirect GA event with provider="" and pollutes the report.
 */
export function isValidProviderSlug(providerSlug: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(providerSlug);
}

export function getAffiliateUrl(
  providerSlug: string,
  params?: AffiliateParams,
  fallbackUrl?: string,
): string {
  providerSlug = SLUG_ALIASES[providerSlug] ?? providerSlug;
  const url = affiliateLinks[providerSlug] || fallbackUrl;
  if (!url) {
    // Our own comparison, so a slug with no entry above sends the reader back
    // to us. The scrape health step (check-scrape-health.ts) fails the run
    // when a scraped slug lands here.
    return "https://sendmoneycompare.com/send-money";
  }

  if (providerSlug === "wise") {
    if (params?.sourceCurrency || params?.targetCurrency) {
      return buildWiseDeepLink(params ?? {});
    }
    return appendClickref(appendUtms(url, params?.clickId, { corridor: params?.corridor, amount: params?.sourceAmount, source: params?.source, from: params?.sourceCurrency, to: params?.targetCurrency }), params?.clickref);
  }

  if (PARTNER_GROUP_SLUGS.has(providerSlug)) {
    return buildPartnerGroupLink(providerSlug, params ?? {});
  }

  if (providerSlug === "remitly") {
    return buildRemitlyDeepLink(params ?? {});
  }

  if (providerSlug === "western-union") {
    return buildWesternUnionDeepLink(params ?? {});
  }

  if (providerSlug === "instarem") {
    if (params?.sourceCurrency || params?.targetCurrency) {
      return buildInstaremDeepLink(params ?? {});
    }
    return appendClickref(appendUtms(url, params?.clickId, { corridor: params?.corridor, amount: params?.sourceAmount, source: params?.source, from: params?.sourceCurrency, to: params?.targetCurrency }), params?.clickref);
  }

  // A ref-parameter partner (TapTap Send) linked to one of its own pages: that
  // page, carrying the same ref parameter its homepage link carries.
  const deep = providerSlug === "taptap-send" ? providerPageUrl(providerSlug, params?.page, params?.site) : null;
  const target = deep ? withQueryOf(url, deep) : url;

  return appendClickref(appendUtms(target, params?.clickId, { corridor: params?.corridor, amount: params?.sourceAmount, source: params?.source, from: params?.sourceCurrency, to: params?.targetCurrency }), params?.clickref);
}

/**
 * A provider's website as we publish it in machine-readable data (JSON-LD
 * `url`): for a ref-parameter partner (TapTap Send) its referral link, so an
 * AI agent that takes the provider's URL from our page keeps our referral.
 */
export function publishedProviderWebsite(slug: string, website: string, source: string): string {
  return slug === "taptap-send" ? getAffiliateUrl(slug, { source }) : website;
}

/** `page` with every query parameter of `link` (TapTap's `ref=sendmoneycompare`). */
function withQueryOf(link: string, page: string): string {
  const u = new URL(page);
  for (const [k, v] of new URL(link).searchParams) u.searchParams.set(k, v);
  return u.toString();
}

export function getGoUrl(providerSlug: string, params?: AffiliateParams): string {
  // Guard against empty/malformed slugs (e.g. a quote with no providerSlug,
  // see unified-quotes.ts fallback to ""). Rendering `/go/` with no slug
  // produces a live button that, when clicked, fires affiliate_redirect with
  // provider="" — polluting the provider report. Returning the generic
  // send-money page keeps the link working without emitting a junk redirect.
  if (!isValidProviderSlug(providerSlug)) {
    return "/send-money";
  }
  const base = `/go/${providerSlug}`;
  const searchParams = new URLSearchParams();
  if (params?.sourceCurrency) searchParams.set("from", params.sourceCurrency);
  if (params?.targetCurrency) searchParams.set("to", params.targetCurrency);
  if (params?.sourceAmount) searchParams.set("amount", String(params.sourceAmount));
  if (params?.clickref) searchParams.set("src", params.clickref);
  if (params?.ad) searchParams.set("ad", params.ad);
  if (params?.page) searchParams.set("page", params.page);
  const qs = searchParams.toString();
  return qs ? `${base}?${qs}` : base;
}
