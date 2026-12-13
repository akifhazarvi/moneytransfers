import Link from "@/components/EligibleLink";
import Container from "@/components/Container";
import { getTranslations } from "next-intl/server";

/**
 * The body of every 404: the [locale] boundary (a notFound() thrown while a
 * page renders on demand) and the root app/not-found.tsx, which Next serves for
 * unmatched URLs and for prerendered routes' unknown params (dynamicParams =
 * false). One component, so the two cannot drift apart.
 *
 * The h1 names the page ("Page not found"); "404" is a styled label above it.
 * Until 2026-12-13 the h1 was the bare number and the name an h2.
 */
export default async function NotFoundContent() {
  const t = await getTranslations({ locale: "en", namespace: "notFound" });

  return (
    <Container className="py-16 text-center">
      <p className="text-display font-light text-[var(--color-primary)] mb-4" aria-hidden="true">{t("title")}</p>
      <h1 className="text-h4 font-normal text-[var(--color-on-surface)] mb-3">{t("description")}</h1>
      <p className="text-sm text-[var(--color-on-surface-variant)] mb-8 max-w-md mx-auto">
        {t("descriptionDetail")}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 h-10 px-6 text-sm font-medium rounded-full bg-[var(--color-cta)] text-[var(--color-cta-text)] hover:bg-[var(--color-cta-hover)] transition-colors"
        >
          {t("goHome")}
        </Link>
        <Link
          href="/send-money"
          className="inline-flex items-center gap-2 h-10 px-6 text-sm font-medium rounded-full border border-[var(--color-outline)] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)] transition-colors"
        >
          {t("compareRates")}
        </Link>
        <Link
          href="/companies"
          className="inline-flex items-center gap-2 h-10 px-6 text-sm font-medium rounded-full border border-[var(--color-outline)] text-[var(--color-on-surface)] hover:bg-[var(--color-surface-dim)] transition-colors"
        >
          {t("providerReviews")}
        </Link>
      </div>
    </Container>
  );
}
