"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type LastRun = { model: string; lang: string; aBilled: number; bBilled: number; change: number } | null;

const PREFER = ["MedQuery", "Typing", "Either"] as const;

/** Feedback goes to a private Google Sheet via /api/tester/feedback. */
export function FeedbackForm({ lastRun }: { lastRun: LastRun }) {
  const [rating, setRating] = useState<number | null>(null);
  const [prefer, setPrefer] = useState<(typeof PREFER)[number] | null>(null);
  const [text, setText] = useState("");
  const [contact, setContact] = useState("");
  const [trap, setTrap] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  const ready = rating !== null || prefer !== null || text.trim().length > 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || status === "sending") return;
    setStatus("sending");
    try {
      const res = await fetch("/api/tester/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, prefer, text, contact, website: trap, lastRun }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Something went wrong.");
      setStatus("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-base border-2 border-border bg-secondary-background p-6 shadow-shadow">
        <p className="font-heading text-2xl tracking-[-0.03em]">Thank you.</p>
        <p className="mt-2 text-[15px]">Your feedback went straight to Prabhanshu.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6 rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow sm:p-7">
      <fieldset>
        <legend className="font-mono text-xs font-bold uppercase tracking-wide">How easy was MedQuery to use?</legend>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[11px] uppercase">Hard</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={rating === n}
              onClick={() => setRating(rating === n ? null : n)}
              className={buttonClass(rating === n ? "default" : "neutral", "icon", "size-10 text-sm")}
            >
              {n}
            </button>
          ))}
          <span className="font-mono text-[11px] uppercase">Easy</span>
        </div>
      </fieldset>

      <fieldset>
        <legend className="font-mono text-xs font-bold uppercase tracking-wide">Which would you rather use?</legend>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {PREFER.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={prefer === p}
              onClick={() => setPrefer(prefer === p ? null : p)}
              className={buttonClass(prefer === p ? "default" : "neutral", "sm", "normal-case text-sm tracking-normal")}
            >
              {p}
            </button>
          ))}
        </div>
      </fieldset>

      <label className="grid gap-2">
        <span className="font-mono text-xs font-bold uppercase tracking-wide">What would you change?</span>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 2000))}
          rows={4}
          dir="auto"
          placeholder="Anything that was confusing, missing or surprising…"
          className="rounded-base border-2 border-border bg-secondary-background p-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
        />
      </label>

      <label className="grid gap-2">
        <span className="font-mono text-xs font-bold uppercase tracking-wide">
          Name or email <span className="font-normal normal-case">(optional, if you’d like a reply)</span>
        </span>
        <input
          value={contact}
          onChange={(e) => setContact(e.target.value.slice(0, 200))}
          className="h-11 rounded-base border-2 border-border bg-secondary-background px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
        />
      </label>

      {/* Spam trap: people never see this field */}
      <input
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={trap}
        onChange={(e) => setTrap(e.target.value)}
        name="website"
        className="absolute -left-[9999px] size-px opacity-0"
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-[46ch] text-xs leading-snug text-foreground/75">
          {lastRun
            ? "Your last run’s token counts are attached (model, language and numbers only, never your question)."
            : "Only what you write here is sent. Your questions and key are never shared."}
        </p>
        <button type="submit" disabled={!ready || status === "sending"} className={buttonClass("default")}>
          {status === "sending" ? "Sending…" : "Send feedback"}
        </button>
      </div>
      {status === "error" && (
        <p role="alert" className={cn("rounded-base border-2 border-border bg-chart-4/25 px-3 py-2 text-sm")}>
          {error}
        </p>
      )}
    </form>
  );
}
