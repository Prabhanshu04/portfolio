"use client";

import { X } from "lucide-react";
import { useMemo, useState } from "react";
import { buttonClass } from "@/components/ui/button";
import { AXES, buildCode, INTENTS, LANGUAGES, MAX_KEYWORDS, type MedQueryState } from "@/content/medquery";
import { cn } from "@/lib/utils";
import { Radar } from "./radar";

/**
 * The MedQuery interface (condition A): language, intent, keywords, the
 * radar chart and the code it writes. Shared by the test page and the
 * live demo in the Visual Bypass pop-up.
 */
export function MedQueryPanel({
  q,
  setQ,
  header,
  className,
}: {
  q: MedQueryState;
  setQ: (q: MedQueryState) => void;
  header?: React.ReactNode;
  className?: string;
}) {
  const [kw, setKw] = useState("");
  const code = useMemo(() => buildCode(q), [q]);
  const activeAxes = AXES.filter((ax) => ax.code in q.axes).map((ax) => ({ ...ax, value: q.axes[ax.code] }));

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

  return (
    <div className={cn("overflow-hidden rounded-base border-2 border-border bg-secondary-background shadow-shadow", className)}>
      {header && <div className="flex items-center gap-4 border-b-2 border-border p-5">{header}</div>}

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
