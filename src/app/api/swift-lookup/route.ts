import { NextResponse } from "next/server";
import { getSwiftCountryByCode } from "@/data/swift-codes";
import { GONE_SWIFT_SLUGS } from "@/lib/gone-swift";

/**
 * Directory lookup for the SWIFT code checker on /swift-codes (2026-12-07).
 * Bing: "swift code checker" ~1,100 searches a week, and the hub only listed
 * codes by country. The checker validates the code's structure in the browser;
 * this answers the one thing the browser cannot know — whether our directory
 * (src/data/scraped/swift-codes.json) lists the code, and for which bank.
 *
 * It reads only our own scraped directory, never SWIFT or a provider at request
 * time. Scope is the hub's: retired country pages (GONE_SWIFT_SLUGS) are out,
 * so the counts the hub prints describe what this can find. A miss means "not
 * in our directory", never "not a real code", and the checker says so.
 *
 * The response is a pure function of the code and the directory, so the CDN
 * may keep it for a day; the directory changes only with a deploy.
 */
const CODE = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

export function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("code") ?? "";
  const code = raw.replace(/[\s-]/g, "").toUpperCase();
  if (!CODE.test(code)) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const country = getSwiftCountryByCode(code.slice(4, 6));
  const inScope = country && !GONE_SWIFT_SLUGS.has(country.slug) ? country : undefined;
  const bic8 = code.slice(0, 8);
  // An 8-character code is the primary office, the same as its XXX form.
  const branch = code.length === 11 ? code.slice(8) : "XXX";
  const sameBank = inScope?.branches.filter((b) => b.bic8 === bic8) ?? [];
  const exact = sameBank.find((b) => b.branchCode === branch);
  const named = exact ?? sameBank.find((b) => b.headOffice) ?? sameBank[0];

  const body = {
    code,
    listed: exact ? "exact" : sameBank.length ? "bank" : "none",
    country: inScope ? { name: inScope.name, slug: inScope.slug } : null,
    bank: named
      ? {
          name: named.bankName,
          city: named.city,
          // Only the matched branch's own details; for a bank-only match the
          // reader gets the bank's name and how many codes we list for it.
          branchCode: exact ? exact.branchCode : null,
          headOffice: exact ? exact.headOffice : null,
          address: exact ? exact.address || null : null,
        }
      : null,
    codesForBank: sameBank.length,
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
