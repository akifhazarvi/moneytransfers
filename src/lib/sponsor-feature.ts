/**
 * What the featured unit (SponsorFeature) prints for a sponsorship's priority
 * routes: the sponsor's own row from generateQuotes(), the list every
 * comparison table renders, at `featured.amount`. Server-only (it reads the
 * quote data); the page passes these few numbers to the client component, so
 * no dataset crosses into the browser bundle.
 *
 * A route shows the sponsor's payout and a Send button only where the sponsor
 * pays within MAX_SPONSOR_GAP_PCT of the route's top payout: the same quality
 * bar every sponsored card meets. Elsewhere the route links to the comparison.
 */
import { generateQuotes } from "@/lib/quotes-engine";
import { cashPickupFor } from "@/lib/cash-pickup";
import { currencies } from "@/data/transfer-currencies";
import { sponsorRowWithinGap, type Sponsorship } from "@/data/sponsorships";

export interface SponsorFeatureRoute {
  from: string;
  to: string;
  /** "India": the destination as the unit names it. */
  country: string;
  /** "₹": the receive currency's symbol, or its code. */
  symbol: string;
  amount: number;
  /** Ranked providers on this route at `amount` (the comparison's count). */
  compared: number;
  /** The sponsor's own row, when it clears the quality bar. */
  quote: { receiveAmount: number; fee: number } | null;
  /** The sponsor's cash-pickup payout at `amount` (paid from a bank account, else by debit card), from its own catalog. */
  cash: number | null;
}

/** Destination names for the routes sponsors have named; anything else falls back to the currency's own name. */
const DESTINATION: Readonly<Record<string, string>> = {
  INR: "India",
  MXN: "Mexico",
  GTQ: "Guatemala",
  PHP: "Philippines",
};

export function sponsorFeatureRoutes(s: Sponsorship): SponsorFeatureRoute[] {
  const amount = s.featured?.amount ?? 1000;
  return s.priorityRoutes.map((route) => {
    const [from, to] = route.split("-");
    const rows = generateQuotes(amount, from, to);
    const ranked = rows.filter((r) => !r.isIndicative && !r.unranked);
    const row = sponsorRowWithinGap(ranked, s.provider);
    const cur = currencies.find((c) => c.code === to);
    const cp = row ? cashPickupFor(s.provider, from, to, amount) : null;
    const cashPrice = cp?.bank ?? cp?.card ?? null;
    return {
      from,
      to,
      country: DESTINATION[to] ?? cur?.name ?? to,
      symbol: cur?.symbol ?? `${to} `,
      amount,
      compared: ranked.length,
      quote: row ? { receiveAmount: row.receiveAmount, fee: row.fee } : null,
      cash: cashPrice ? cashPrice.receiveAmount : null,
    };
  });
}

const PLACE: Readonly<Record<string, string>> = { USD: "the US", CAD: "Canada", PHP: "the Philippines" };

/** "from the US to India, Mexico, Guatemala and the Philippines": a sponsorship's priority routes in prose. */
export function priorityRoutesText(s: Sponsorship): string {
  const pairs = s.priorityRoutes.map((r) => r.split("-") as [string, string]);
  const froms = [...new Set(pairs.map(([f]) => PLACE[f] ?? f))];
  const tos = pairs.map(([, t]) => PLACE[t] ?? DESTINATION[t] ?? t);
  const list = tos.length > 1 ? `${tos.slice(0, -1).join(", ")} and ${tos[tos.length - 1]}` : tos.join("");
  return `from ${froms.join(" and ")} to ${list}`;
}
