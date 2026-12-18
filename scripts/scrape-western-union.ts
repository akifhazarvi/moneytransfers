/**
 * Western Union, US and Canadian senders: its own price catalog, bank deposit
 * AND cash pickup.
 *
 * WHY
 * Until 2026-12-18 every US/CA Western Union row came from comparison feeds
 * (Wise comparison, Monito): bank deposit only, so the one thing Western Union
 * sells that the apps do not, cash collected at an agent, had no price on the
 * site. Western Union is a paying sponsor on USD and CAD routes from
 * 2026-12-18 (src/data/sponsorships.ts), which changes nothing here: these are
 * its standard prices, ranked like everyone else's.
 *
 * SOURCE (anonymous public endpoint, the one scrape-gulf.ts uses for Gulf senders)
 *   POST https://www.westernunion.com/wuconnect/prices/catalog
 *   sender  { client: "WUCOM", channel: "WWEB", funds_in: "*", curr_iso3, cty_iso2_ext, send_amount }
 *   receiver{ curr_iso3, cty_iso2_ext, cty_iso2 }
 * WUCOM/WWEB is the `cloudPricingConfigWeb` both the US and the Canadian
 * send-money pages carry (checked 2026-12-18). The reply lists, per service
 * (`service`: "500" Direct to Bank, "000" Money In Minutes = cash pickup,
 * "800" mobile money, "20x" to a card), one price per way of paying
 * (`fund_in`), each with `gross_fee`, `fx_rate` and `receive_amount`.
 *
 * FIELD SEMANTICS (verified 2026-12-17/18 against the feeds' WU rows)
 *  - The fee is charged on top: receive_amount = send × fx_rate and
 *    gross_amount = send + fee. Rows are restated to the site's convention, a
 *    total outlay of `sendAmount`: receive = (send − fee) × rate.
 *  - The payment method changes the price, sometimes a lot (US→GBP $1,000,
 *    cash: 7.99 at 0.7659 from a bank account, 7.99 at 0.7084 by debit card).
 *    The ranked row is the BANK-FUNDED price, which is what the feeds already
 *    showed for Western Union (same fee and rate to the cent at the same
 *    moment): US `AC` (bank account, ACH); Canada `IR` (Interac e-Transfer —
 *    the code is not in WU's script map, but the Canadian page offers "Pay
 *    with Interac e-Transfer", and IR's prices match the Wise comparison's WU
 *    rows: CAD→PHP $100 fee 0 at 43.80, where Plaid `PA` charged 0.99), then
 *    Plaid `PA`.
 *  - Cash pickup is recorded for the bank-funded price AND by debit card
 *    (`DC`), because both are things a sender can choose and they differ.
 *  - `pricing_context` carries a one-letter flag after the receive amount;
 *    every price seen so far says `S`. A row with any other flag is skipped and
 *    logged, so a promotional price can never be stored as the rate (CLAUDE.md
 *    failure mode 9). The $0 first-transfer offer is not in the catalog: it is
 *    applied at checkout (src/data/sponsorships.ts `offer`).
 *  - Status P0039 "FOUND ITEMS ABOVE MAX PAYOUT" is a warning about other
 *    amounts, not a refusal; the prices in the reply are good.
 *
 * OUTPUT
 *  - western-union-quotes.json: bank deposit, ranked (tier 1 in unified-quotes,
 *    source `wu-catalog`). In history like any *-quotes.json.
 *  - western-union-cash-pickup.json: cash pickup. Deliberately NOT named
 *    *-quotes.json, so history and the ranking never read it; it is a labelled
 *    extra price (src/lib/cash-pickup.ts), not a row in the comparison — a cash
 *    payout and a bank deposit are different products.
 * A run that returns nothing keeps the previous files (failure mode 11).
 *
 * New routes show in the comparison only: corridor pages are capped by
 * src/data/corridor-page-allowlist.ts (strict rule 13).
 */
import * as fs from "fs";
import * as path from "path";
import { sendAmountsFor, type ProviderQuote } from "./lib/browser";
import { roundRate } from "./lib/scrape-budget";

const SCRAPED = path.join(__dirname, "..", "src", "data", "scraped");
const QUOTES_FILE = path.join(SCRAPED, "western-union-quotes.json");
const CASH_FILE = path.join(SCRAPED, "western-union-cash-pickup.json");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const NOW = new Date().toISOString();

interface Sender {
  cc: string;
  cur: string;
  /** Bank funding codes, preferred first, with the label rows carry. */
  bank: { code: string; label: string }[];
}
export const SENDERS: Sender[] = [
  { cc: "US", cur: "USD", bank: [{ code: "AC", label: "Bank account (ACH)" }] },
  { cc: "CA", cur: "CAD", bank: [{ code: "IR", label: "Interac e-Transfer" }, { code: "PA", label: "Bank account (online banking)" }] },
];
const CARD = { code: "DC", label: "Debit card" };

/**
 * Destinations: the single-country currencies the feeds quoted Western Union on
 * from USD or CAD on 2026-12-18. EUR and XOF are left to the feeds: one
 * currency, many countries, and Western Union prices each country separately.
 */
export const DESTS: { cc: string; cur: string }[] = [
  ["AR", "ARS"], ["BD", "BDT"], ["BR", "BRL"], ["CL", "CLP"], ["CN", "CNY"], ["CO", "COP"],
  ["CZ", "CZK"], ["DO", "DOP"], ["EG", "EGP"], ["ET", "ETB"], ["GB", "GBP"], ["GH", "GHS"],
  ["GT", "GTQ"], ["HK", "HKD"], ["HN", "HNL"], ["HT", "HTG"], ["HU", "HUF"], ["ID", "IDR"],
  ["IN", "INR"], ["JM", "JMD"], ["JP", "JPY"], ["KE", "KES"], ["KR", "KRW"], ["LK", "LKR"],
  ["MA", "MAD"], ["MX", "MXN"], ["MY", "MYR"], ["NG", "NGN"], ["NP", "NPR"], ["PE", "PEN"],
  ["PH", "PHP"], ["PK", "PKR"], ["PL", "PLN"], ["RO", "RON"], ["SG", "SGD"], ["TH", "THB"],
  ["TR", "TRY"], ["TZ", "TZS"], ["UA", "UAH"], ["UG", "UGX"], ["VN", "VND"], ["ZA", "ZAR"],
  ["US", "USD"], ["CA", "CAD"],
].map(([cc, cur]) => ({ cc, cur }));

export interface WuPayGroup {
  fund_in?: string;
  pricing_context?: string;
  fx_rate?: number;
  gross_fee?: number;
  receive_amount?: number;
}
export interface WuGroup {
  service?: string;
  service_name?: string;
  fund_out_mnem?: string;
  pay_groups?: WuPayGroup[];
}

/** One price for a total outlay of `sendAmount`, in the site's convention. */
export interface WuPrice {
  fundIn: string;
  paymentMethod: string;
  fee: number;
  exchangeRate: number;
  receiveAmount: number;
}

/** A cash-pickup price pair for one route and amount (western-union-cash-pickup.json). */
export interface CashPickupRow {
  providerSlug: "western-union";
  sendCurrency: string;
  receiveCurrency: string;
  receiveCountry: string;
  sendAmount: number;
  /** Paid from a bank account: the funding the ranked bank-deposit row uses. */
  bank: WuPrice | null;
  /** Paid by debit card. */
  card: WuPrice | null;
  dateCollected: string;
  source: string;
}

/** The one-letter flag after the receive amount in `pricing_context` ("S" so far). */
export function pricingFlag(ctx: string | undefined): string | null {
  const m = /\/\d+(?:\.\d+)?\/\d+(?:\.\d+)?\/([A-Z])\/[\d.]+\/[\d.]+\//.exec(ctx ?? "");
  return m ? m[1] : null;
}

/** Restate one catalog price to a total outlay of `sendAmount`. Null when unusable. */
export function priceFrom(pg: WuPayGroup | undefined, sendAmount: number, label: string, skipped: Record<string, number>): WuPrice | null {
  if (!pg) return null;
  const rate = Number(pg.fx_rate);
  const fee = Number(pg.gross_fee);
  if (!(rate > 0) || !Number.isFinite(fee) || fee < 0 || fee >= sendAmount) return null;
  const flag = pricingFlag(pg.pricing_context);
  if (flag !== "S") {
    const key = `flag ${flag ?? "missing"}`;
    skipped[key] = (skipped[key] ?? 0) + 1;
    return null;
  }
  return {
    fundIn: String(pg.fund_in),
    paymentMethod: label,
    fee: Math.round(fee * 100) / 100,
    exchangeRate: roundRate(rate),
    receiveAmount: Math.round((sendAmount - fee) * rate * 100) / 100,
  };
}

function bankPrice(group: WuGroup | undefined, sender: Sender, amount: number, skipped: Record<string, number>): WuPrice | null {
  for (const b of sender.bank) {
    const pg = group?.pay_groups?.find((p) => p.fund_in === b.code);
    if (pg) return priceFrom(pg, amount, b.label, skipped);
  }
  return null;
}

/**
 * Pick the bank-deposit and cash-pickup prices out of one catalog reply.
 * Bank deposit is service "500" (Direct to Bank); India lists UPI as "50A"
 * under the same fund-out, at the same price. Cash pickup is "000".
 */
export function parseCatalog(
  groups: WuGroup[],
  sender: Sender,
  amount: number,
  skipped: Record<string, number> = {},
): { bank: WuPrice | null; cash: { bank: WuPrice | null; card: WuPrice | null } | null } {
  const bankGroup = groups.find((g) => g.service === "500") ?? groups.find((g) => g.fund_out_mnem === "DB");
  const cashGroup = groups.find((g) => g.service === "000");
  const bank = bankPrice(bankGroup, sender, amount, skipped);
  const cash = cashGroup
    ? {
        bank: bankPrice(cashGroup, sender, amount, skipped),
        card: priceFrom(cashGroup.pay_groups?.find((p) => p.fund_in === CARD.code), amount, CARD.label, skipped),
      }
    : null;
  return { bank, cash: cash && (cash.bank || cash.card) ? cash : null };
}

async function catalog(sender: Sender, dest: { cc: string; cur: string }, amount: number): Promise<{ status: number; groups: WuGroup[] }> {
  const body = {
    header_request: { version: "0.5", request_type: "PRICECATALOG" },
    sender: { client: "WUCOM", channel: "WWEB", funds_in: "*", curr_iso3: sender.cur, cty_iso2_ext: sender.cc, send_amount: String(amount) },
    receiver: { curr_iso3: dest.cur, cty_iso2_ext: dest.cc, cty_iso2: dest.cc },
  };
  const res = await fetch("https://www.westernunion.com/wuconnect/prices/catalog", {
    method: "POST",
    headers: { "User-Agent": UA, Accept: "application/json, text/html", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) return { status: res.status, groups: [] };
  const json = (await res.json().catch(() => null)) as { services_groups?: WuGroup[] } | null;
  return { status: res.status, groups: json?.services_groups ?? [] };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Run tasks with at most `limit` in flight, a short jittered pause between each. */
async function pool<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const out: T[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: limit }, async () => {
      while (next < tasks.length) {
        const i = next++;
        out[i] = await tasks[i]();
        await sleep(250 + Math.random() * 350);
      }
    }),
  );
  return out;
}

function readJson<T>(file: string): T[] {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T[];
  } catch {
    return [];
  }
}

async function main() {
  console.log("=== Western Union price catalog (US, CA) ===\n");
  const start = Date.now();
  const quotes: ProviderQuote[] = [];
  const cashRows: CashPickupRow[] = [];
  const skipped: Record<string, number> = {};
  let blocked = false;

  for (const sender of SENDERS) {
    const source = `wu-catalog-${sender.cc.toLowerCase()}`;
    const statuses: Record<string, number> = {};
    const tasks = DESTS.filter((d) => d.cur !== sender.cur).flatMap((dest) =>
      sendAmountsFor(sender.cur).map((amount) => async () => {
        if (blocked) return;
        try {
          const { status, groups } = await catalog(sender, dest, amount);
          statuses[status] = (statuses[status] ?? 0) + 1;
          if (status === 403 || status === 429) {
            blocked = true;
            return;
          }
          const { bank, cash } = parseCatalog(groups, sender, amount, skipped);
          if (bank) {
            quotes.push({
              provider: "Western Union",
              providerSlug: "western-union",
              providerType: "moneyTransferProvider",
              sendCurrency: sender.cur,
              receiveCurrency: dest.cur,
              receiveCountry: dest.cc,
              sendAmount: amount,
              fee: bank.fee,
              exchangeRate: bank.exchangeRate,
              receiveAmount: bank.receiveAmount,
              paymentMethod: bank.paymentMethod,
              deliveryMethod: "Bank Deposit",
              deliveryEstimate: null,
              dateCollected: NOW,
              source,
            });
          }
          if (cash) {
            cashRows.push({
              providerSlug: "western-union",
              sendCurrency: sender.cur,
              receiveCurrency: dest.cur,
              receiveCountry: dest.cc,
              sendAmount: amount,
              bank: cash.bank,
              card: cash.card,
              dateCollected: NOW,
              source,
            });
          }
        } catch (err) {
          const key = `error ${(err as Error).name}`;
          statuses[key] = (statuses[key] ?? 0) + 1;
        }
      }),
    );
    await pool(tasks, 3);
    const bankN = quotes.filter((q) => q.source === source).length;
    const cashN = cashRows.filter((q) => q.source === source).length;
    const st = Object.entries(statuses).map(([k, v]) => `${k}×${v}`).join(", ");
    console.log(`  ${bankN ? "✓" : "✗"} ${sender.cc}: ${bankN} bank-deposit + ${cashN} cash-pickup prices from ${tasks.length} requests (${st})`);
    if (blocked) {
      console.log(`  ✗ ${sender.cc}: refused (403/429) — stopping`);
      break;
    }
  }
  if (Object.keys(skipped).length) {
    console.log(`  · skipped prices: ${Object.entries(skipped).map(([k, v]) => `${k}×${v}`).join(", ")} (a flag other than S may be a promotion: read a raw reply)`);
  }

  // A sender that returned nothing this run keeps its previous rows; the merge
  // layer's 72h stale gate expires them and the health step flags the file.
  const fresh = new Set(quotes.map((q) => q.source));
  const carriedQuotes = readJson<ProviderQuote>(QUOTES_FILE).filter((q) => !fresh.has(q.source));
  const freshCash = new Set(cashRows.map((q) => q.source));
  const carriedCash = readJson<CashPickupRow>(CASH_FILE).filter((q) => !freshCash.has(q.source));

  if (quotes.length === 0) {
    console.error("\n✗ Western Union: 0 quotes — keeping the previous files");
    process.exit(0);
  }
  const byRoute = <T extends { sendCurrency: string; receiveCurrency: string; sendAmount: number }>(a: T, b: T) =>
    a.sendCurrency.localeCompare(b.sendCurrency) || a.receiveCurrency.localeCompare(b.receiveCurrency) || a.sendAmount - b.sendAmount;
  fs.writeFileSync(QUOTES_FILE, JSON.stringify([...quotes, ...carriedQuotes].sort(byRoute), null, 2));
  fs.writeFileSync(CASH_FILE, JSON.stringify([...cashRows, ...carriedCash].sort(byRoute), null, 2));
  console.log(
    `\n✓ ${quotes.length} + ${carriedQuotes.length} carried → western-union-quotes.json; ` +
      `${cashRows.length} + ${carriedCash.length} carried → western-union-cash-pickup.json (${Math.round((Date.now() - start) / 1000)}s)`,
  );
}

if (require.main === module) main();
