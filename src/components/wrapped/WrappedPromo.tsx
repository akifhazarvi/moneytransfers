/**
 * The homepage's way into /wrapped/2026: one dark gradient strip under the
 * comparison. A server component (it reads the edition's JSON through
 * @/lib/wrapped, which must never reach a client bundle). Its figures come
 * from the same file the page prints (rule 7).
 */
import Link from "@/components/EligibleLink";
import { WRAPPED as W, WRAPPED_PATH, climber, millions, topLeader } from "@/lib/wrapped";

export default function WrappedPromo() {
  const top = topLeader().top;
  const c = climber();
  return (
    <section aria-label={`${W.year} Wrapped`} className="my-6 sm:my-10">
      <Link
        href={WRAPPED_PATH}
        className="group relative block overflow-hidden rounded-3xl px-6 py-7 sm:px-10 sm:py-9 text-white no-underline"
        style={{
          background:
            "radial-gradient(circle at 92% 0%, rgba(91,43,255,0.9) 0%, rgba(91,43,255,0) 50%), radial-gradient(circle at 0% 110%, rgba(255,46,126,0.85) 0%, rgba(255,46,126,0) 45%), #0b0a10",
        }}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">New · Our year in review</p>
            {/* A promo titles itself with a styled <p>, never a heading (rule 4). */}
            <p className="mt-2 flex items-baseline gap-3 leading-none">
              <span
                className="text-5xl sm:text-6xl font-black tracking-tight"
                style={{ background: "linear-gradient(100deg, #ffd23f, #ff2e7e 45%, #8a6bff 75%, #4cc9f0)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}
              >
                {W.year}
              </span>
              <span className="text-4xl sm:text-5xl italic" style={{ fontFamily: "var(--font-display)" }}>
                Wrapped
              </span>
            </p>
            <p className="mt-3 max-w-xl text-sm sm:text-base text-white/80 leading-relaxed">
              {`${top.name} paid the most on ${top.sharePct}% of route-days, ${c.name} was the breakout, and the best day to send was a date nobody could have picked. The year in money transfers, from ${millions(W.scale.quotesRecorded)} quotes.`}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-white px-5 py-3 text-sm font-bold text-[#0b0a10] transition-transform group-hover:-translate-y-0.5 sm:self-center">
            See the year <span aria-hidden="true">→</span>
          </span>
        </div>
      </Link>
    </section>
  );
}
