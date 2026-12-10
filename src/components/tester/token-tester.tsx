"use client";

import { ArrowRight, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import {
  AXES,
  buildCode,
  EMPTY_QUERY,
  EXAMPLE,
  INTENTS,
  LANGUAGES,
  MAX_KEYWORDS,
  MAX_QUESTION,
  MEDQUERY_GUIDE,
  COMPATIBLE_BASES,
  modelLabel,
  PROVIDERS,
  type ModelChoice,
  type ProviderId,
  PLAIN_INSTRUCTIONS,
  type MedQueryState,
} from "@/content/medquery";
import { billed, runModel, type RunResult } from "@/lib/providers";
import { cn, pad } from "@/lib/utils";
import { FeedbackForm, type LastRun } from "./feedback-form";
import { Radar } from "./radar";

const A_COLOR = "var(--main)"; // fuchsia
const B_COLOR = "var(--chart-3)"; // orange (fuchsia + periwinkle look the same to colour-blind readers)

type Outcome = { status: "idle" } | { status: "loading" } | { status: "done"; result: RunResult } | { status: "error"; message: string };
type HistoryRow = { n: number; model: string; lang: string; aCached: number; a: number; b: number; change: number };

const fmt = (n: number) => n.toLocaleString("en-US");
/** A vs B, as a signed change: −62 means MedQuery used 62% fewer tokens. */
const changeOf = (a: number, b: number) => (b === 0 ? 0 : ((a - b) / b) * 100);

/* ---------- small building blocks ---------- */

function Badge({ letter, color }: { letter: "A" | "B"; color: string }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-border font-mono text-base font-bold" style={{ background: color }}>
      {letter}
    </span>
  );
}

function SectionHead({ n, title, aside }: { n: number; title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="font-mono text-xs font-bold uppercase tracking-wide">{pad(n)}</p>
        <h2 className="font-heading text-[clamp(1.9rem,4vw,2.75rem)] leading-none tracking-[-0.04em]">{title}</h2>
      </div>
      {aside && <div className="font-mono text-xs uppercase tracking-wide">{aside}</div>}
    </div>
  );
}

function Label({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <p className="font-mono text-xs font-bold uppercase tracking-wide">{children}</p>
      {right && <p className="font-mono text-xs">{right}</p>}
    </div>
  );
}

function Chip({ on, onClick, children, className }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={buttonClass(on ? "default" : "neutral", "sm", cn("normal-case text-sm tracking-normal", className))}>
      {children}
    </button>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full border-2 border-border transition-colors focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 focus-visible:outline-none",
        on ? "bg-main" : "bg-secondary-background",
      )}
    >
      <span className={cn("absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-border transition-all", on ? "left-[18px] bg-foreground" : "left-[3px] bg-secondary-background")} />
    </button>
  );
}

/* ---------- the page ---------- */

export function TokenTester({ instructions }: { instructions: { a: number; b: number } }) {
  const [providerId, setProviderId] = useState<ProviderId>("openai");
  const [modelName, setModelName] = useState(PROVIDERS[0].suggestions[0]);
  const [baseUrl, setBaseUrl] = useState(COMPATIBLE_BASES[0].url);
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [q, setQ] = useState<MedQueryState>(EMPTY_QUERY);
  const [kw, setKw] = useState("");
  const [question, setQuestion] = useState("");
  const [a, setA] = useState<Outcome>({ status: "idle" });
  const [b, setB] = useState<Outcome>({ status: "idle" });
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [count, setCount] = useState<number | null>(null);

  const provider = PROVIDERS.find((p) => p.id === providerId)!;
  const model: ModelChoice = { provider: providerId, model: modelName.trim(), baseUrl: providerId === "compatible" ? baseUrl.trim() : undefined };
  const label = modelLabel(model);
  const code = useMemo(() => buildCode(q), [q]);
  const activeAxes = AXES.filter((ax) => ax.code in q.axes).map((ax) => ({ ...ax, value: q.axes[ax.code] }));
  const running = a.status === "loading" || b.status === "loading";

  useEffect(() => {
    fetch("/api/tester/count")
      .then((r) => r.json())
      .then((d) => typeof d.count === "number" && setCount(d.count))
      .catch(() => {});
  }, []);

  const typedLang = /[\u0900-\u097F]/.test(question) ? "HI" : /[\u0600-\u06FF]/.test(question) ? "AR" : /[a-z]/i.test(question) ? "EN" : null;
  const langMismatch = typedLang && typedLang !== q.lang ? { a: LANGUAGES.find((l) => l.id === q.lang)!.label, b: LANGUAGES.find((l) => l.id === typedLang)!.label } : null;

  const missing = !model.model
    ? "Type a model name in step 01"
    : providerId === "compatible" && !/^https?:\/\//.test(baseUrl.trim())
      ? "Add the provider’s base URL in step 01"
      : !key.trim()
    ? "Add your API key in step 01"
    : !q.intent
      ? "Choose an intent in condition A"
      : !question.trim()
        ? "Type the question in condition B"
        : null;

  function addKeyword(raw: string) {
    const word = raw.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!word || q.keywords.length >= MAX_KEYWORDS || q.keywords.includes(word)) return;
    setQ({ ...q, keywords: [...q.keywords, word] });
    setKw("");
  }

  function toggleAxis(code: string) {
    const axes = { ...q.axes };
    if (code in axes) delete axes[code];
    else axes[code] = 1;
    setQ({ ...q, axes });
  }

  async function run() {
    if (missing || running) return;
    setA({ status: "loading" });
    setB({ status: "loading" });
    const [ra, rb] = await Promise.allSettled([
      runModel(model, key.trim(), MEDQUERY_GUIDE, code),
      runModel(model, key.trim(), PLAIN_INSTRUCTIONS, question.trim()),
    ]);
    const msg = (r: PromiseRejectedResult) => (r.reason instanceof Error ? r.reason.message : "The request failed.");
    setA(ra.status === "fulfilled" ? { status: "done", result: ra.value } : { status: "error", message: msg(ra) });
    setB(rb.status === "fulfilled" ? { status: "done", result: rb.value } : { status: "error", message: msg(rb) });
    if (ra.status !== "fulfilled" || rb.status !== "fulfilled") return;

    const aB = billed(ra.value);
    const bB = billed(rb.value);
    const row: HistoryRow = { n: history.length + 1, model: label, lang: q.lang, aCached: ra.value.cached, a: aB, b: bB, change: changeOf(aB, bB) };
    setHistory((h) => [...h, row]);

    // Count the test (numbers only — never the question, keywords or key)
    fetch("/api/tester/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: label,
        lang: q.lang,
        intent: q.intent,
        axes: activeAxes.length,
        keywords: q.keywords.length,
        a: { input: ra.value.input, cached: ra.value.cached, output: ra.value.output, ms: ra.value.ms },
        b: { input: rb.value.input, cached: rb.value.cached, output: rb.value.output, ms: rb.value.ms },
      }),
    })
      .then((r) => r.json())
      .then((d) => setCount((c) => (typeof d.count === "number" ? d.count : c === null ? null : c + 1)))
      .catch(() => {});
  }

  const last = history.at(-1);
  const lastRun: LastRun = last ? { model: last.model, lang: last.lang, aBilled: last.a, bBilled: last.b, change: Math.round(last.change) } : null;
  const avg = history.length ? history.reduce((s, r) => s + r.change, 0) / history.length : null;
  const done = a.status === "done" && b.status === "done" ? { a: a.result, b: b.result } : null;

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Hero + counter */}
      <section className="grid overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow md:grid-cols-[1.7fr_1fr]">
        <div className="flex min-h-[260px] flex-col justify-between p-6 sm:p-10">
          <p className="font-mono text-xs font-bold uppercase tracking-wide">A token-cost experiment</p>
          <h1 className="mt-10 font-heading text-[clamp(2.6rem,7vw,4.6rem)] uppercase leading-[0.9] tracking-[-0.05em]">
            Visual Bypass:
            <br />
            test the UI
          </h1>
        </div>
        <div className="flex flex-col justify-between gap-8 border-t-2 border-border bg-main p-6 sm:p-10 md:border-t-0 md:border-l-2">
          <div>
            <p className="font-heading text-[clamp(3rem,7vw,4.5rem)] leading-none tracking-[-0.05em]" aria-live="polite">
              {count === null ? "—" : fmt(count)}
            </p>
            <p className="mt-1 font-mono text-xs font-bold uppercase tracking-wide">Times tested so far</p>
          </div>
          <p className="text-[19px] font-bold leading-snug">
            Ask the same health question two ways, on the same model, and see what each one costs.
          </p>
          <a href="#key" className="font-mono text-xs uppercase tracking-wide hover:underline">
            Scroll to start ↓
          </a>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how">
        <div className="mb-4 flex justify-between font-mono text-xs uppercase tracking-wide">
          <p id="how" className="font-bold">How it works</p>
          <p>3 steps</p>
        </div>
        <ol className="grid gap-5 md:grid-cols-3">
          {[
            ["Add your key", "Pick a model and paste your API key."],
            ["Ask twice", "Build the question in MedQuery, then type the same question in your own words."],
            ["Compare", "Run both and see how many tokens each one used."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow">
              <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-border bg-background font-mono text-sm font-bold">{pad(i + 1)}</span>
              <div>
                <p className="font-heading text-xl tracking-[-0.02em]">{t}</p>
                <p className="mt-1 text-[15px] leading-snug">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* 01 — key */}
      <section id="key" className="scroll-mt-6">
        <SectionHead n={1} title="Add your key" aside="Stays in this tab" />
        <div className="grid gap-5 rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow sm:p-7 lg:grid-cols-2">
          <label className="grid gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wide">Provider</span>
            <select
              value={providerId}
              onChange={(e) => {
                const next = PROVIDERS.find((p) => p.id === e.target.value)!;
                setProviderId(next.id);
                setModelName(next.suggestions[0] ?? "");
              }}
              className={"h-12 rounded-base border-2 border-border bg-secondary-background px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"}
            >
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wide">
              Model <span className="font-normal normal-case">(any model your key can use)</span>
            </span>
            <input
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              list="model-suggestions"
              spellCheck={false}
              autoComplete="off"
              placeholder={providerId === "compatible" ? "e.g. meta-llama/llama-3.3-70b-instruct" : "Type or pick a model"}
              className={cn("h-12 rounded-base border-2 border-border bg-secondary-background px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2", "font-mono text-sm")}
            />
            <datalist id="model-suggestions">
              {provider.suggestions.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          {providerId === "compatible" && (
            <label className="grid gap-2 lg:col-span-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wide">
                Base URL <span className="font-normal normal-case">(any OpenAI-compatible API)</span>
              </span>
              <input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                list="base-suggestions"
                spellCheck={false}
                autoComplete="off"
                placeholder="https://…/v1"
                className={cn("h-12 rounded-base border-2 border-border bg-secondary-background px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2", "font-mono text-sm")}
              />
              <datalist id="base-suggestions">
                {COMPATIBLE_BASES.map((b) => (
                  <option key={b.url} value={b.url} label={b.label} />
                ))}
              </datalist>
            </label>
          )}
          <label className="grid gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wide">API key from {provider.keyFrom}</span>
            <span className="flex h-12 overflow-hidden rounded-base border-2 border-border focus-within:ring-2 focus-within:ring-black focus-within:ring-offset-2">
              <input
                type={showKey ? "text" : "password"}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                placeholder="Paste your key"
                className="min-w-0 flex-1 bg-secondary-background px-3 font-mono text-sm outline-none"
              />
              <button type="button" onClick={() => setShowKey(!showKey)} className="border-l-2 border-border px-4 font-mono text-xs font-bold uppercase hover:bg-main">
                {showKey ? "Hide" : "Show"}
              </button>
            </span>
          </label>
          <p className="self-end rounded-base border-l-4 border-main bg-background px-4 py-3 text-sm leading-snug">
            <b>Private by design.</b> Your key stays in this tab and goes straight to {providerId === "compatible" ? "the provider" : provider.label}. It’s never
            stored or sent to this website. Each run makes two short calls on your account.
          </p>
        </div>
      </section>

      {/* 02 — the two conditions */}
      <section>
        <SectionHead
          n={2}
          title="Two conditions"
          aside={
            <button
              type="button"
              onClick={() => {
                setQ(EXAMPLE.query);
                setQuestion(EXAMPLE.question);
              }}
              className={buttonClass("neutral", "default", "normal-case text-sm tracking-normal")}
            >
              Fill in an example ↘
            </button>
          }
        />
        <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
          {/* A — MedQuery */}
          <div className="overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow">
            <div className="flex items-center gap-4 border-b-2 border-border p-5">
              <Badge letter="A" color={A_COLOR} />
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wide">Condition A</p>
                <p className="font-heading text-2xl tracking-[-0.03em]">MedQuery</p>
              </div>
            </div>

            <div className="border-b-2 border-border p-5">
              <Label>Language</Label>
              <div className="flex gap-2.5">
                {LANGUAGES.map((l) => (
                  <Chip key={l.id} on={q.lang === l.id} onClick={() => setQ({ ...q, lang: l.id })} className="min-w-12 font-bold">
                    <abbr title={l.label} className="no-underline">
                      {l.id}
                    </abbr>
                  </Chip>
                ))}
              </div>
            </div>

            <div className="border-b-2 border-border p-5">
              <Label>What do you want? · pick one</Label>
              <div className="flex flex-wrap gap-2.5">
                {INTENTS.map((it) => (
                  <Chip key={it.id} on={q.intent === it.id} onClick={() => setQ({ ...q, intent: it.id })}>
                    {it.label}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="border-b-2 border-border p-5">
              <Label right={`${q.keywords.length}/${MAX_KEYWORDS}`}>Keywords · up to {MAX_KEYWORDS}</Label>
              <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-base border-2 border-border p-2 focus-within:ring-2 focus-within:ring-black focus-within:ring-offset-2">
                {q.keywords.map((w) => (
                  <span key={w} dir="auto" className="inline-flex items-center gap-1.5 rounded-[4px] border-2 border-border bg-background py-1 pr-1.5 pl-2.5 text-sm font-bold shadow-[2px_2px_0_0_#000]">
                    {w}
                    <button type="button" aria-label={`Remove ${w}`} onClick={() => setQ({ ...q, keywords: q.keywords.filter((k) => k !== w) })} className="rounded-sm hover:bg-main">
                      <X className="size-3.5" strokeWidth={3} />
                    </button>
                  </span>
                ))}
                {q.keywords.length < MAX_KEYWORDS && (
                  <input
                    value={kw}
                    dir="auto"
                    onChange={(e) => (e.target.value.endsWith(",") ? addKeyword(e.target.value.slice(0, -1)) : setKw(e.target.value))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addKeyword(kw);
                      } else if (e.key === "Backspace" && !kw && q.keywords.length) {
                        setQ({ ...q, keywords: q.keywords.slice(0, -1) });
                      }
                    }}
                    onBlur={() => addKeyword(kw)}
                    placeholder="Add a keyword, press Enter"
                    aria-label="Add a keyword"
                    className="min-w-[10rem] flex-1 bg-transparent px-1.5 py-1 text-[15px] outline-none"
                  />
                )}
              </div>
            </div>

            <div className="grid md:grid-cols-[minmax(0,15rem)_1fr]">
              <div className="border-b-2 border-border md:border-r-2 md:border-b-0">
                {(["felt", "focus"] as const).map((g) => (
                  <div key={g}>
                    <div className="flex items-center justify-between border-b-2 border-border bg-background px-4 py-2.5">
                      <p className="font-mono text-xs font-bold uppercase tracking-wide">{g === "felt" ? "How it feels" : "What I care about"}</p>
                      <p className="font-mono text-xs">{g === "felt" ? "0–5" : "0–3"}</p>
                    </div>
                    {AXES.filter((ax) => ax.group === g).map((ax) => (
                      <div key={ax.code} className="flex items-center gap-3 border-b border-border/25 bg-background/35 px-4 py-2 last:border-b-2 last:border-border">
                        <span className="w-9 font-mono text-[11px] font-bold">{ax.code}</span>
                        <span className="flex-1 text-sm">{ax.label}</span>
                        <Toggle on={ax.code in q.axes} onClick={() => toggleAxis(ax.code)} label={ax.label} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="p-4">
                <div className="flex justify-between font-mono text-xs uppercase tracking-wide">
                  <p className="font-bold">Radar chart</p>
                  <p>Drag the points</p>
                </div>
                <Radar axes={activeAxes} onChange={(c, v) => setQ({ ...q, axes: { ...q.axes, [c]: v } })} />
              </div>
            </div>

            <div className="grid border-t-2 border-border bg-main sm:grid-cols-[9rem_1fr]">
              <div className="border-b-2 border-border p-4 sm:border-r-2 sm:border-b-0">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wide">Axes on</p>
                <p className="mt-1 font-mono text-xl font-bold">
                  {activeAxes.length} / {AXES.length}
                </p>
              </div>
              <div className="p-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-wide">What MedQuery sends</p>
                <p dir="auto" className="mt-1 font-mono text-[13px] leading-relaxed break-words">
                  {code}
                </p>
              </div>
            </div>
          </div>

          {/* B — typed */}
          <div className="flex flex-col overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow">
            <div className="flex items-center gap-4 border-b-2 border-border p-5">
              <Badge letter="B" color={B_COLOR} />
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wide">Condition B</p>
                <p className="font-heading text-2xl tracking-[-0.03em]">Typed question</p>
              </div>
            </div>
            <label className="flex flex-1 flex-col p-5">
              <span className="mb-3 font-mono text-xs font-bold uppercase tracking-wide">Your health question</span>
              <textarea
                value={question}
                dir="auto"
                onChange={(e) => setQuestion(e.target.value.slice(0, MAX_QUESTION))}
                placeholder="Ask in your own words…"
                className="min-h-[260px] flex-1 resize-y rounded-base border-2 border-border p-3 text-[15px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              />
              <span className="mt-2 text-right font-mono text-xs">
                {fmt(question.length)} / {fmt(MAX_QUESTION)} characters
              </span>
            </label>
            <p className="border-t-2 border-border bg-background p-5 text-[15px] leading-snug">
              ↳ Ask the same thing as in A, in the same language. No tags, no chart: just your words.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={run}
          disabled={!!missing || running}
          className={cn(
            "mt-8 flex w-full items-center justify-between rounded-base border-2 border-border px-6 py-5 text-left transition-all sm:px-8",
            missing || running
              ? "cursor-not-allowed border-border/40 bg-foreground/10 text-foreground/50"
              : "bg-main shadow-shadow hover:translate-x-boxShadowX hover:translate-y-boxShadowY hover:shadow-none",
          )}
        >
          <span>
            <span className="block font-heading text-2xl uppercase tracking-[-0.03em]">{running ? "Running both…" : "Run both"}</span>
            {missing && <span className="mt-1 block font-mono text-xs uppercase tracking-wide">{missing}</span>}
            {!missing && langMismatch && (
              <span className="mt-1 block text-sm">
                Heads-up: A is set to {langMismatch.a}, but B is written in {langMismatch.b}. For a fair test, use the same language in both.
              </span>
            )}
          </span>
          <span className="grid size-12 place-items-center rounded-full border-2 border-current bg-secondary-background/70">
            <ArrowRight className="size-5" />
          </span>
        </button>
      </section>

      {/* 03 — results */}
      <section>
        <SectionHead
          n={3}
          title="Compare results"
          aside={
            <span className="flex gap-4">
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-full border-2 border-border" style={{ background: A_COLOR }} /> A · MedQuery
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-3 rounded-full border-2 border-border" style={{ background: B_COLOR }} /> B · Typed
              </span>
            </span>
          }
        />
        <div className="grid gap-6 md:grid-cols-2">
          <ResultCard letter="A" title="MedQuery" color={A_COLOR} outcome={a} modelLabel={label} instructions={instructions.a} />
          <ResultCard letter="B" title="Typed question" color={B_COLOR} outcome={b} modelLabel={label} instructions={instructions.b} />
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-wide text-foreground/70">AI answers for this experiment. Not medical advice.</p>
      </section>

      {/* 04 — token difference */}
      <section>
        <SectionHead n={4} title="Token difference" aside={`${history.length} ${history.length === 1 ? "run" : "runs"} this session`} />
        {done ? <Difference a={done.a} b={done.b} instructions={instructions} firstRun={history.length <= 1} /> : (
          <div className="grid min-h-44 place-items-center rounded-base border-2 border-dashed border-border bg-secondary-background/50 p-6 text-center font-bold uppercase">
            The difference shows here after a run.
          </div>
        )}

        <div className="mt-12 mb-4 flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-heading text-2xl tracking-[-0.03em]">Your runs</h3>
          <p className="rounded-base border-2 border-border bg-secondary-background px-3 py-2 text-sm">
            Average: <b className="font-mono">{avg === null ? "—" : `${avg > 0 ? "+" : ""}${avg.toFixed(1)}%`}</b>
          </p>
        </div>
        <div className="overflow-x-auto rounded-base border-2 border-border bg-secondary-background shadow-shadow">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-main font-mono text-xs uppercase">
              <tr>
                {["Run", "Model", "Language", "A · from cache", "A · billed input", "B · billed input", "A vs B"].map((h) => (
                  <th key={h} className="border-b-2 border-border px-4 py-3 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-foreground/75">
                    No runs yet. Your runs stay in this tab and disappear when you leave.
                  </td>
                </tr>
              ) : (
                history.map((r) => (
                  <tr key={r.n} className="border-b border-border/20 last:border-0">
                    <td className="px-4 py-3 font-mono">{pad(r.n)}</td>
                    <td className="px-4 py-3">{r.model}</td>
                    <td className="px-4 py-3 font-mono">{r.lang}</td>
                    <td className="px-4 py-3 font-mono">{fmt(r.aCached)}</td>
                    <td className="px-4 py-3 font-mono">{fmt(r.a)}</td>
                    <td className="px-4 py-3 font-mono">{fmt(r.b)}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {r.change > 0 ? "+" : ""}
                      {r.change.toFixed(1)}%
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 05 — feedback */}
      <section>
        <SectionHead n={5} title="Your feedback" aside="Goes to Prabhanshu only" />
        <FeedbackForm lastRun={lastRun} />
      </section>
    </div>
  );
}

function ResultCard({
  letter,
  title,
  color,
  outcome,
  modelLabel,
  instructions,
}: {
  letter: "A" | "B";
  title: string;
  color: string;
  outcome: Outcome;
  modelLabel: string;
  instructions: number;
}) {
  return (
    <div className="flex flex-col">
      <div className="mb-3 flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full border-2 border-border font-mono text-sm font-bold" style={{ background: color }}>
          {letter}
        </span>
        <p className="font-bold">{title}</p>
      </div>
      <div className={cn("flex min-h-[360px] flex-1 flex-col rounded-base border-2 border-border shadow-shadow", outcome.status === "done" ? "bg-secondary-background" : "bg-background")}>
        {outcome.status === "idle" && (
          <div className="m-auto max-w-[32ch] p-6 text-center">
            <span className="mx-auto grid size-16 place-items-center rounded-full border-2 border-border bg-secondary-background font-mono text-xl font-bold">{letter}</span>
            <p className="mt-5 font-heading text-2xl tracking-[-0.03em]">No result yet</p>
            <p className="mt-2 text-[15px] leading-snug">Add your key, fill in both conditions, then press Run both.</p>
          </div>
        )}
        {outcome.status === "loading" && (
          <div className="m-auto p-6 text-center">
            <span className="mx-auto block size-12 animate-spin rounded-full border-4 border-border border-t-transparent" aria-hidden />
            <p className="mt-4 font-mono text-xs uppercase tracking-wide">Asking {modelLabel}…</p>
          </div>
        )}
        {outcome.status === "error" && (
          <div className="m-5 rounded-base border-2 border-border bg-chart-4/25 p-4" role="alert">
            <p className="font-bold">That didn’t work.</p>
            <p className="mt-1 text-sm break-words">{outcome.message}</p>
          </div>
        )}
        {outcome.status === "done" && (
          <>
            <div dir="auto" className="max-h-80 flex-1 overflow-y-auto p-5 text-[15px] leading-relaxed whitespace-pre-wrap">
              {outcome.result.text || <span className="text-foreground/60">(The model returned no text.)</span>}
            </div>
            <dl className="grid grid-cols-2 border-t-2 border-border sm:grid-cols-4">
              {[
                ["Input", outcome.result.input],
                ["From cache", outcome.result.cached],
                ["Output", outcome.result.output],
                ["Time", `${(outcome.result.ms / 1000).toFixed(1)}s`],
              ].map(([k, v], i) => (
                <div key={k as string} className={cn("p-3", i > 0 && "border-l-2 border-border", i === 2 && "max-sm:border-l-0 max-sm:border-t-2", i === 3 && "max-sm:border-t-2")}>
                  <dt className="font-mono text-[10px] uppercase tracking-wide">{k}</dt>
                  <dd className="font-mono text-lg font-bold">{typeof v === "number" ? fmt(v) : v}</dd>
                </div>
              ))}
            </dl>
            <p className="border-t-2 border-border bg-background px-3 py-2 font-mono text-[11px] leading-snug">
              Input ≈ {fmt(instructions)} instructions + {fmt(Math.max(0, outcome.result.input - instructions))} question
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function CompareBars({ a, b }: { a: number; b: number }) {
  const max = Math.max(a, b, 1);
  return (
    <div className="space-y-3">
      {[
        ["A · MedQuery", a, A_COLOR],
        ["B · Typed", b, B_COLOR],
      ].map(([label, v, c]) => (
        <div key={label as string} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[8rem_1fr]">
          <p className="text-sm font-bold">{label}</p>
          <div className="relative mr-20 h-7">
            <span className="absolute inset-y-0 left-0 rounded-r-[4px] border-2 border-border" style={{ width: `max(${((v as number) / max) * 100}%, 4px)`, background: c as string }} />
            <span className="absolute top-1/2 -translate-y-1/2 font-mono text-sm font-bold" style={{ left: `calc(${((v as number) / max) * 100}% + 8px)` }}>
              {fmt(v as number)}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

const sentence = (change: number, a: number, b: number, what: string) =>
  change < 0
    ? `MedQuery used ${Math.abs(change).toFixed(0)}% fewer ${what} than typing.`
    : change > 0
      ? `MedQuery used ${(a / Math.max(b, 1)).toFixed(1)}× the ${what} of typing.`
      : `Both used the same number of ${what}.`;

function Difference({ a, b, instructions, firstRun }: { a: RunResult; b: RunResult; instructions: { a: number; b: number }; firstRun: boolean }) {
  const aB = billed(a);
  const bB = billed(b);
  const aQ = Math.max(0, a.input - instructions.a);
  const bQ = Math.max(0, b.input - instructions.b);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow sm:p-7">
        <p className="font-mono text-xs font-bold uppercase tracking-wide">What you paid for</p>
        <p className="mt-2 mb-6 max-w-[28ch] font-heading text-[clamp(1.4rem,2.6vw,1.9rem)] leading-tight tracking-[-0.03em]">
          {sentence(changeOf(aB, bB), aB, bB, "billed input tokens")}
        </p>
        <CompareBars a={aB} b={bB} />
        <p className="mt-5 text-sm leading-snug text-foreground/80">
          Billed input = everything sent, minus what the provider reused from its cache. A sent {fmt(a.input)} ({fmt(a.cached)} from cache), B sent {fmt(b.input)} (
          {fmt(b.cached)} from cache).
        </p>
      </div>
      <div className="rounded-base border-2 border-border bg-secondary-background p-5 shadow-shadow sm:p-7">
        <p className="font-mono text-xs font-bold uppercase tracking-wide">Just the question</p>
        <p className="mt-2 mb-6 max-w-[28ch] font-heading text-[clamp(1.4rem,2.6vw,1.9rem)] leading-tight tracking-[-0.03em]">
          {sentence(changeOf(aQ, bQ), aQ, bQ, "tokens for the question itself")}
        </p>
        <CompareBars a={aQ} b={bQ} />
        <p className="mt-5 text-sm leading-snug text-foreground/80">
          Without the fixed instructions: MedQuery’s code vs. your typed words. Instructions estimated with OpenAI’s tokenizer (≈ {fmt(instructions.a)} for A,{" "}
          {fmt(instructions.b)} for B), so this is exact on OpenAI models and close on others.
        </p>
      </div>
      {a.cached === 0 && (
        <p className="rounded-base border-2 border-border bg-background p-5 text-[15px] leading-snug lg:col-span-2">
          <b>Why is MedQuery more expensive here?</b> It sends about {fmt(instructions.a)} tokens of instructions with every question, so the model can read
          the code. Providers store long instructions they’ve just seen and charge much less to reuse them, but{" "}
          {firstRun ? "only from the second run: run both again with the same model to see it." : "this model didn’t reuse them this time. That’s the GPT-5.4 effect from the thesis: whether a provider reuses the instructions decides whether MedQuery saves money."}
        </p>
      )}
    </div>
  );
}
