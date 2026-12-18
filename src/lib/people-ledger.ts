import { visitorId } from "@/lib/activity-store";

/**
 * The people ledger: every person who uses the site, by country and UTC day,
 * from the first page they load to the provider's site. Owner, 2026-12-18:
 * "track every single person … data for each country". GA4 cannot do this:
 * in the EU/EEA/UK/CH it sees only visitors who allow analytics (40 Allows for
 * 845 banners in the 28 days to Dec 18), and its server events cannot tell an
 * on-site tap from a /go URL opened elsewhere. This needs no consent because
 * it identifies no one and stores nothing on the device:
 *
 *   ppl:v1:<day>:<CC>:<step>  HyperLogLog: how many different people took the
 *                             step that day. A person is visitorId() (HMAC of
 *                             IP + user agent + the day, the live activity
 *                             store's), which HyperLogLog keeps only as
 *                             registers and which changes every day, so no
 *                             one is followed across days.
 *                             step: loaded | visit | compared | clicked | reached | outside
 *                             (loaded = loaded a page and ran its script;
 *                             visit = then scrolled, tapped or typed)
 *   fun:v1:<day>              one hash, "<CC>:<field>" → count:
 *     load                    page loads (every page whose script ran)
 *     lsrc:<origin>           landing loads by where they came from (as src: below)
 *     view, land              engaged page views (non-landing / landing)
 *     src:<origin>            landings by where the visit came from: utm_<utm_source>
 *                             when the link carried one, else the referring site's
 *                             hostname, else "direct" (no referrer: apps, AI chat
 *                             apps, bookmarks, typed). Hostname only, never a path.
 *     compared                comparisons run (any comparison form)
 *     click:<p>               Send clicks on our pages: the /go hit carries the
 *                             click_id AiSourceInjector stamps on every on-site
 *                             click. The click token (genuine_click) misses
 *                             most phone taps; this does not.
 *     review:<on|ext>:<p>     review page engaged (first pointer/touch/key)
 *     fwd:site:<p>            forwarded to the provider; the click began on our pages
 *     fwd:pressed:<p>         forwarded after a person pressed Continue on a
 *                             review page reached from elsewhere (AI answer, shared link)
 *     fwd:direct:<p>:<origin> forwarded straight from a /go link opened outside our
 *                             pages (TapTap, a direct sponsor)
 *     held:<p>:<origin>       a /go link opened outside our pages that went to the
 *                             review page first (every other provider)
 *                             <origin>: the link's own src tag when it carries one
 *                             (llms, ai_api, extension …), else the referring site's
 *                             hostname, else "none" (the browser or app sent no referrer)
 *     fwd:plain:<p>           a Continue without the pressed mark, sent to the plain site (not a partner click)
 *
 * Partners count fwd:site + fwd:pressed + fwd:direct. People are loaded →
 * visit → compared → clicked → reached on our pages, and "outside": people who came
 * to a /go link from outside our pages. "reached" is everyone forwarded to a
 * provider's partner link. Only self-identifying crawler user agents are left
 * out. Keys expire after 90 days.
 *
 * Budget (Upstash Free, 500K commands a month, shared with activity-store.ts):
 * one HINCRBY per count, one PFADD per person-step, and an EXPIRE only the
 * first time a key or field appears that day. /go hits from outside our pages
 * are the bulk: ~2–3K a day in Dec 2026 at two commands each, ~120–180K a
 * month. Page loads (from 2026-12-18) add two or three commands each. Past the cap writes fail quietly (every call here is caught); watch
 * the Upstash usage page, and move to pay-as-you-go before it is reached.
 *
 * Read: npm run report:people [-- --days=28]
 */

const KEEP_SECONDS = 90 * 86400;
const URL_ = () => process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
const TOKEN = () => process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";

export type PersonStep = "loaded" | "visit" | "compared" | "clicked" | "reached" | "outside";

const day = () => new Date().toISOString().slice(0, 10);
const cc = (country: string | null | undefined) => (country && /^[A-Z]{2}$/i.test(country) ? country.toUpperCase() : "XX");
const slug = (provider: string) => (/^[a-z0-9-]{1,40}$/.test(provider) ? provider : "other");
/** A source label safe inside a "<CC>:<field>" key: no colon, bounded. */
export const sourceLabel = (value: string | null | undefined, fallback: string) => {
  const clean = (value || "").toLowerCase().replace(/^www\./, "").replace(/[^a-z0-9._-]/g, "_").slice(0, 60);
  return clean || fallback;
};

async function pipeline(commands: (string | number)[][]): Promise<unknown[]> {
  const url = URL_();
  const token = TOKEN();
  if (!url || !token) return [];
  const res = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!res.ok) return [];
  return ((await res.json()) as { result?: unknown }[]).map((r) => r.result ?? null);
}

/**
 * Count `fields` for one country today and add the person to `steps`. The
 * EXPIREs are sent only when the first pipeline says a key is new (HINCRBY
 * returned 1, PFADD on an empty key returned 1 and PFCOUNT is 1), so a normal
 * hit costs one command per field and per step.
 */
async function record(country: string | null | undefined, fields: string[], steps: PersonStep[], person?: string): Promise<void> {
  try {
    const d = day();
    const c = cc(country);
    const hashKey = `fun:v1:${d}`;
    const people = person ? steps.map((s) => `ppl:v1:${d}:${c}:${s}`) : [];
    const commands: (string | number)[][] = [
      ...fields.map((f) => ["HINCRBY", hashKey, `${c}:${f}`, 1]),
      ...people.map((k) => ["PFADD", k, person!]),
    ];
    if (!commands.length) return;
    const results = await pipeline(commands);
    const expire: (string | number)[][] = [];
    if (results.slice(0, fields.length).some((n) => Number(n) === 1)) expire.push(["EXPIRE", hashKey, KEEP_SECONDS]);
    people.forEach((k, i) => {
      if (Number(results[fields.length + i]) === 1) expire.push(["EXPIRE", k, KEEP_SECONDS]);
    });
    if (expire.length) await pipeline(expire);
  } catch {
    /* a count must never fail the request it rides on */
  }
}

/** The person behind a request, for today's HyperLogLogs only. */
export function personFrom(request: Request): string | undefined {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ua = request.headers.get("user-agent") || "";
  return ip ? visitorId(ip, ua) : undefined;
}

/**
 * A page load (TrafficTally's first beacon, sent when the page's script runs,
 * before any scroll or tap): counts the people who leave without touching the
 * page too, which the engaged view below leaves out. Owner, 2026-12-18: "we
 * need to track all kind of users". It includes automated browsers that run
 * our script; the engaged view is the comparable line across days.
 */
export function ledgerLoaded(country: string | null, landing: boolean, person?: string, origin?: string): Promise<void> {
  return record(country, landing ? ["load", `lsrc:${sourceLabel(origin, "direct")}`] : ["load"], ["loaded"], person);
}

/** An engaged page view (TrafficTally's beacon); a landing carries where it came from. */
export function ledgerPageView(country: string | null, landing: boolean, person?: string, origin?: string): Promise<void> {
  return record(country, landing ? ["land", `src:${sourceLabel(origin, "direct")}`] : ["view"], ["visit"], person);
}

/** A comparison run from any comparison form. */
export function ledgerCompared(country: string | null, person?: string): Promise<void> {
  return record(country, ["compared"], ["compared"], person);
}

/** The review page was engaged (its first pointer, touch, wheel or key). */
export function ledgerReviewEngaged(country: string | null, provider: string, origin: "on" | "ext"): Promise<void> {
  return record(country, [`review:${origin}:${slug(provider)}`], []);
}

/**
 * One hit on /go or /out, after the redirect decision. Self-identifying
 * crawler user agents are not counted. A first hit carrying click_id is an
 * on-site Send click; one without came from outside our pages; a Continue
 * carries `o=x` when its review page was reached from outside.
 */
export function ledgerRedirect(input: {
  provider: string;
  country: string | null | undefined;
  person?: string;
  isBot: boolean;
  /** First hit (not a Continue) with AiSourceInjector's click_id. */
  onSiteClick: boolean;
  continued: boolean;
  /** Continue pressed by a person: h=1 or a valid click token. */
  pressed: boolean;
  /** Continue from a review page reached from elsewhere (`o=x`). */
  externalReview: boolean;
  forwarded: boolean;
  untracked: boolean;
  /** For a hit from outside our pages: its src tag, else the referring host. */
  origin?: string;
}): Promise<void> {
  if (input.isBot) return Promise.resolve();
  const p = slug(input.provider);
  const fields: string[] = [];
  const steps: PersonStep[] = [];
  if (input.onSiteClick) {
    fields.push(`click:${p}`);
    steps.push("clicked");
  } else if (!input.continued) {
    steps.push("outside");
    if (!input.forwarded) fields.push(`held:${p}:${sourceLabel(input.origin, "none")}`);
  }
  if (input.forwarded) {
    if (input.untracked) fields.push(`fwd:plain:${p}`);
    else if (input.continued && !input.pressed) {
      // A Continue link opened without the press mark that still forwards (a
      // direct sponsor's): no sign a person pressed it on a review page.
      fields.push(`fwd:direct:${p}:continue_link`);
    } else if (input.continued ? !input.externalReview : input.onSiteClick) fields.push(`fwd:site:${p}`);
    else if (input.continued) fields.push(`fwd:pressed:${p}`);
    else fields.push(`fwd:direct:${p}:${sourceLabel(input.origin, "none")}`);
    if (!input.untracked) steps.push("reached");
  }
  return record(input.country, fields, steps, input.person);
}
