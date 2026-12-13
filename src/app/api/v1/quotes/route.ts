import { parseAmount, parseCurrency } from "@/lib/extension-api";
import { apiJson, authorize, badRequest, buildPublicQuotes, rateLimitResponse } from "@/lib/public-api";

// Quotes change only when the scrapers run (every 6h) and a deploy bakes them
// in, the same as /api/ext/v1/compare. The CDN serves repeats of a keyed URL.
export const revalidate = 3600;

/**
 * GET /api/v1/quotes?from=USD&to=INR&amount=1000&key=smc_…
 *
 * The public Data API: the rows /send-money ranks for a route and amount, as
 * clean JSON (src/lib/public-api.ts). Free, CC BY 4.0, with a free key: since
 * 2026-12-13 a call without one is a 401 (src/lib/api-keys.ts), except the
 * live demo on /developers.
 */
export async function GET(req: Request) {
  const limited = rateLimitResponse(req);
  if (limited) return limited;
  const decision = await authorize(req);
  if (decision.refusal) return decision.refusal;
  const { searchParams } = new URL(req.url);
  const from = parseCurrency(searchParams.get("from"));
  const to = parseCurrency(searchParams.get("to"));
  const amount = parseAmount(searchParams.get("amount") ?? "1000");
  if (!from || !to || from === to || !amount) {
    return badRequest("Give 'from' and 'to' as different three-letter currency codes and 'amount' between 0 and 1,000,000.");
  }
  return apiJson(buildPublicQuotes(from, to, amount, decision.access), decision);
}
