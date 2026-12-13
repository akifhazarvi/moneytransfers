import { parseCurrency } from "@/lib/extension-api";
import { apiJson, authorize, badRequest, buildPublicHistory, rateLimitResponse } from "@/lib/public-api";

// The history gains one day per published day of rates.
export const revalidate = 3600;

/**
 * GET /api/v1/history?from=USD&to=INR&key=smc_…
 *
 * Daily mid-market rates for a currency pair, oldest first — the series behind
 * /exchange-rates history and the midmarket-rates CSV. Free, CC BY 4.0, with a
 * free key (src/lib/api-keys.ts): since 2026-12-13 a call without one is a
 * 401, except the live demo on /developers.
 */
export async function GET(req: Request) {
  const limited = rateLimitResponse(req);
  if (limited) return limited;
  const decision = await authorize(req);
  if (decision.refusal) return decision.refusal;
  const { searchParams } = new URL(req.url);
  const from = parseCurrency(searchParams.get("from"));
  const to = parseCurrency(searchParams.get("to"));
  if (!from || !to || from === to) {
    return badRequest("Give 'from' and 'to' as different three-letter currency codes.");
  }
  return apiJson(buildPublicHistory(from, to, decision.access), decision);
}
