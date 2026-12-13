import Link from "@/components/EligibleLink";
import { authors } from "@/data/authors";

/**
 * Author, review date and sources line for template-generated pages.
 *
 * WHY
 * The Sep 2026 content brief asks for this twice, for two different reasons:
 * §10-A step 6 ("Add a visible last-updated date and author; add data sources")
 * as part of de-duplicating templated pages, and §5.4 ("Add author details ...
 * to at least your category pages") as an E-E-A-T signal on YMYL finance
 * content. /compare/* already carried this block inline; /companies/*, /iban/*
 * and the corridor pages carried a bare "Updated" date with no named human
 * behind it, which is the half that E-E-A-T actually reads.
 *
 * Kept as one component so the markup, the author link and the methodology link
 * cannot drift apart across the four templates that render it.
 */
export function PageByline({
  authorSlug = "awais-imran",
  reviewerSlug,
  updated,
  cadence = "Data collected every 6 hours",
  sourcesHref = "/methodology",
  sourcesLabel = "Our methodology",
}: {
  authorSlug?: string;
  reviewerSlug?: string;
  /** ISO yyyy-mm-dd. */
  updated: string;
  cadence?: string | null;
  sourcesHref?: string;
  sourcesLabel?: string;
}) {
  const author = authors.find((a) => a.slug === authorSlug);
  // A page "reviewed" by its own author claims an independent check that did
  // not happen (round-3 brief §4.3, /companies/wise). Same person → no line.
  const reviewer =
    reviewerSlug && reviewerSlug !== authorSlug ? authors.find((a) => a.slug === reviewerSlug) : undefined;
  // The dot belongs to the item after it, drawn in that item's left margin.
  // The row is pulled left by one margin inside a clipping box, so the dot of
  // whichever item opens a line — the first, or one that wrapped — falls
  // outside the box: no line ends or starts with a dot. The box is padded by
  // 4px (and pulled back by as much) so focus rings at its edges still show.
  const item =
    "relative ml-9 before:absolute before:inset-y-0 before:-left-5 before:my-auto before:size-1 before:rounded-full before:bg-[var(--color-outline)]";

  return (
    <div className="-m-1 overflow-hidden p-1">
      <div className="-ml-9 flex flex-wrap items-center gap-y-4 text-2sm text-[var(--color-on-surface-variant)]">
        <span className="ml-9">
          {author ? (
            <>
              By{" "}
              <Link href={`/about/${author.slug}`} className="text-[var(--color-primary)] hover:underline">
                {author.name}
              </Link>
            </>
          ) : (
            "SendMoneyCompare Editorial"
          )}
        </span>
        {reviewer && (
          <span className={item}>
            Reviewed by{" "}
            <Link href={`/about/${reviewer.slug}`} className="text-[var(--color-primary)] hover:underline">
              {reviewer.name}
            </Link>
          </span>
        )}
        <time dateTime={updated} className={item}>
          Updated{" "}
          {new Date(updated + "T00:00:00").toLocaleDateString("en-US", {
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </time>
        {cadence && <span className={item}>{cadence}</span>}
        <span className={item}>
          <Link href={sourcesHref} className="text-[var(--color-primary)] hover:underline">
            {sourcesLabel}
          </Link>
        </span>
      </div>
    </div>
  );
}
