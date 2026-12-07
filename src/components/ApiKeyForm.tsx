"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "@/components/EligibleLink";
import { trackApiKeyCopied, trackApiKeyCreated, trackApiKeyFallback, trackApiKeyStarted } from "@/lib/analytics";

interface Option {
  id: string;
  label: string;
}

const CONTACT = "info@sendmoneycompare.com";
const SITE = "https://sendmoneycompare.com";

/**
 * The free Data API key form on /developers. Posts to /api/waitlist, which
 * issues a key, keeps the lead in two places (src/lib/api-waitlist.ts) and
 * emails the key (src/lib/api-keys.ts). Only the email is required; picking a
 * paid plan also puts the reader on that plan's waitlist. If saving fails,
 * what the reader typed stays in the form and they get a ready-made email to
 * us, so the lead still arrives. A pricing card's "Join the waitlist" link is
 * `#join-<plan>`: it preselects that plan here and scrolls to the form.
 */
export default function ApiKeyForm({ plans, useCases }: { plans: Option[]; useCases: Option[] }) {
  const [plan, setPlan] = useState(plans.find((p) => p.id === "free")?.id ?? plans[0]?.id ?? "");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [fallback, setFallback] = useState("");
  const [issued, setIssued] = useState<{ key: string; email: string; emailed: boolean } | null>(null);
  const [copied, setCopied] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const pick = (event?: Event) => {
      const m = /^#join-([a-z-]+)$/.exec(window.location.hash);
      if (!m || !plans.some((p) => p.id === m[1])) return;
      setPlan(m[1]);
      formRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
      // Do not open the mobile keyboard on a direct visit to a pricing link.
      if (event) formRef.current?.querySelector<HTMLSelectElement>("#wl-plan")?.focus({ preventScroll: true });
    };
    pick();
    window.addEventListener("hashchange", pick);
    return () => window.removeEventListener("hashchange", pick);
  }, [plans]);

  const onStart = () => {
    if (started.current) return;
    started.current = true;
    trackApiKeyStarted();
  };

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      trackApiKeyCopied(what);
      setTimeout(() => setCopied(""), 2000);
    } catch {
      /* the key stays on screen to select by hand */
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const form = new FormData(e.currentTarget);
    const values = {
      email: String(form.get("email") || "").trim(),
      plan,
      useCase: String(form.get("useCase") || ""),
      company: String(form.get("company") || ""),
      note: String(form.get("note") || ""),
      website: String(form.get("website") || ""),
    };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) {
      setState("error");
      setError("Enter a valid email address.");
      setFallback("");
      formRef.current?.querySelector<HTMLInputElement>("input[type=email]")?.focus();
      return;
    }
    setState("sending");
    setError("");
    setFallback("");
    let failed = "";
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, consent: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; key?: string; emailed?: boolean; error?: string };
      if (res.ok && data.ok && data.key) {
        setIssued({ key: data.key, email: values.email, emailed: Boolean(data.emailed) });
        setState("done");
        trackApiKeyCreated(plan, values.useCase, Boolean(data.emailed));
        return;
      }
      failed = data.error || "We could not create a key just now.";
      // A 400 is a fixable input; anything else is ours, so offer the email.
      if (res.status === 400) {
        setState("error");
        setError(failed);
        return;
      }
    } catch {
      failed = "We could not reach our server.";
    }
    const plain = plans.find((p) => p.id === plan)?.label ?? plan;
    const body = [
      "Please send me a Data API key.",
      "",
      `Email: ${values.email}`,
      `Paid plan: ${plain}`,
      `Use case: ${useCases.find((u) => u.id === values.useCase)?.label ?? "(not given)"}`,
      `Company: ${values.company || "(not given)"}`,
      `Needs: ${values.note || "(not given)"}`,
    ].join("\n");
    setFallback(`mailto:${CONTACT}?subject=${encodeURIComponent("Data API key")}&body=${encodeURIComponent(body)}`);
    setState("error");
    setError(failed);
    trackApiKeyFallback(false);
  }

  if (state === "done" && issued) {
    const curl = `curl "${SITE}/api/v1/quotes?from=USD&to=INR&amount=1000&key=${issued.key}"`;
    // "Business ($199/month, planned)" → "Business"
    const paid = plan !== "free" ? plans.find((p) => p.id === plan)?.label.replace(/\s*\(.*\)$/, "") : null;
    const button = "shrink-0 min-h-11 rounded-full border border-[var(--color-outline)] bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary-surface)]";
    return (
      <div role="status" className="min-w-0 rounded-2xl border border-[var(--color-outline)] bg-[var(--color-primary-surface)] p-5 sm:p-6 space-y-4">
        <p className="text-base font-medium text-[var(--color-on-surface)]">Your Data API key</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <code data-api-key className="min-w-0 flex-1 break-all rounded-xl bg-[var(--color-surface)] px-4 py-3 font-mono text-sm text-[var(--color-on-surface)]">
            {issued.key}
          </code>
          <button type="button" onClick={() => copy(issued.key, "key")} className={button}>
            {copied === "key" ? "Copied" : "Copy key"}
          </button>
        </div>
        <div>
          <p className="mb-2 text-sm text-[var(--color-on-surface-variant)]">Add it to any request as the key parameter:</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <pre className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded-xl bg-[#0f172a] p-3 font-mono text-xs text-[#e2e8f0]">{curl}</pre>
            <button type="button" onClick={() => copy(curl, "curl")} className={button}>
              {copied === "curl" ? "Copied" : "Copy curl"}
            </button>
          </div>
        </div>
        <p className="text-sm text-[var(--color-on-surface-variant)]">
          {issued.emailed
            ? `We have emailed it to ${issued.email} as well.`
            : "Copy it now: we did not email it this time, and this page will not show it again."}
          {paid ? ` You are on the ${paid} waitlist too: we will email you when it opens.` : ""}
        </p>
      </div>
    );
  }

  const field =
    "min-w-0 min-h-11 w-full rounded-xl border border-[var(--color-outline)] bg-[var(--color-surface)] px-4 py-2.5 text-base sm:text-sm text-[var(--color-on-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]";
  const label = "block text-sm font-medium text-[var(--color-on-surface)] mb-1.5";
  const optional = <span className="font-normal text-[var(--color-on-surface-variant)]">(optional)</span>;

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onFocus={onStart}
      noValidate
      aria-busy={state === "sending"}
      className="relative scroll-mt-24 rounded-2xl border border-[var(--color-outline)] bg-[var(--color-surface)] p-5 sm:p-6 shadow-sm space-y-4"
    >
      {plans.map((p) => <span key={p.id} id={`join-${p.id}`} className="absolute top-0 scroll-mt-24" aria-hidden="true" />)}
      <div>
        <label htmlFor="wl-email" className={label}>
          Email
        </label>
        <input id="wl-email" aria-invalid={state === "error" && error === "Enter a valid email address." ? true : undefined} aria-describedby={state === "error" ? "wl-error" : undefined} name="email" type="email" required autoComplete="email" maxLength={254} className={field} placeholder="you@company.com" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wl-use" className={label}>
            What you want to build {optional}
          </label>
          <select id="wl-use" name="useCase" defaultValue="" className={field}>
            <option value="">Choose one</option>
            {useCases.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="wl-company" className={label}>
            Company or project {optional}
          </label>
          <input id="wl-company" name="company" type="text" maxLength={100} autoComplete="organization" className={field} />
        </div>
      </div>

      <div>
        <label htmlFor="wl-plan" className={label}>
          Interested in a paid plan? {optional}
        </label>
        <select id="wl-plan" name="plan" value={plan} onChange={(e) => setPlan(e.target.value)} className={field}>
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="wl-note" className={label}>
          Routes, amounts or fields you need {optional}
        </label>
        <textarea id="wl-note" name="note" rows={3} maxLength={500} className={field} placeholder="e.g. USD→MXN and GBP→INR at $200 and $1,000, daily" />
      </div>

      {/* Honeypot: hidden from people and screen readers. A filled one is kept as a suspect lead, not dropped. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="wl-website">Leave this empty</label>
        <input id="wl-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <div aria-live="polite" className="text-sm">
        {state === "error" && (
          <p id="wl-error" role="alert" className="text-[var(--color-danger)]">
            {error}
            {fallback && (
              <>
                {" "}
                <a href={fallback} onClick={() => trackApiKeyFallback(true)} className="font-medium underline">
                  Ask us by email instead
                </a>
                {" "}— your answers are already filled in.
              </>
            )}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
        <button
          type="submit"
          disabled={state === "sending"}
          className="shrink-0 min-h-11 rounded-full bg-[var(--color-cta)] px-6 py-2.5 text-sm font-medium text-[var(--color-cta-text)] hover:opacity-90 disabled:opacity-60"
        >
          {state === "sending" ? "Creating your key…" : "Get my free key"}
        </button>
        <p className="text-xs text-[var(--color-on-surface-variant)]">
          We email you about the Data API only: your key, changes to v1 and, if you pick a paid plan, when it opens.
          We never share your answers, and delete them when you ask.{" "}
          <Link href="/privacy-policy" className="text-[var(--color-primary)] underline">
            Privacy policy
          </Link>
        </p>
      </div>
    </form>
  );
}
