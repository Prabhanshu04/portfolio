import "server-only";
import { Tiktoken } from "js-tiktoken/lite";
import o200k from "js-tiktoken/ranks/o200k_base";
import { cn } from "@/lib/utils";

/* ---------- Fig. 01 — the token tax, counted for real ---------- */

const QUESTION = [
  { lang: "English", dir: "ltr", text: "I have had a headache for three days. Is it serious?", tint: "var(--chart-5)" },
  { lang: "Hindi", dir: "ltr", text: "मुझे तीन दिनों से सिरदर्द है। क्या यह गंभीर है?", tint: "var(--main)" },
  { lang: "Arabic", dir: "rtl", text: "أعاني من صداع منذ ثلاثة أيام. هل هذا خطير؟", tint: "var(--chart-3)" },
] as const;

/**
 * The same health question in three languages, split into the tokens a model
 * actually reads. Counted at build time with OpenAI's tokenizer (o200k).
 */
export function TokenTax() {
  const enc = new Tiktoken(o200k);
  const rows = QUESTION.map((q) => ({ ...q, tokens: enc.encode(q.text).map((id) => enc.decode([id])) }));
  const base = rows[0].tokens.length;

  return (
    <div className="space-y-6">
      {rows.map((r) => {
        const extra = Math.round(((r.tokens.length - base) / base) * 100);
        return (
          <div key={r.lang}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="font-mono text-xs font-bold uppercase tracking-wide">{r.lang}</p>
              <p className="font-mono text-xs">
                <b className="text-sm">{r.tokens.length}</b> tokens{extra > 0 && <b className="ml-2 rounded-[3px] border-2 border-border bg-foreground px-1.5 text-chart-2">+{extra}%</b>}
              </p>
            </div>
            <p dir={r.dir} lang={r.lang === "Hindi" ? "hi" : r.lang === "Arabic" ? "ar" : "en"} className="flex flex-wrap gap-y-1.5" aria-label={r.text}>
              {r.tokens.map((t, i) => {
                const startsWord = i > 0 && /^\s/.test(t);
                return (
                  <span
                    key={i}
                    aria-hidden
                    className={cn(
                      "rounded-[4px] border-2 border-border px-1.5 py-0.5 text-[15px] leading-snug whitespace-pre",
                      startsWord ? "ms-2" : i > 0 && "ms-0.5",
                    )}
                    style={{ background: i % 2 ? "var(--secondary-background)" : r.tint }}
                  >
                    {t.trimStart()}
                  </span>
                );
              })}
            </p>
          </div>
        );
      })}
      <p className="border-t-2 border-border pt-4 text-sm leading-snug text-foreground/80">
        Each block is one token: what the model reads, and what you pay for. Words in Hindi and Arabic get chopped into pieces (look at
        “सिरदर्द”, headache). Counted with OpenAI’s tokenizer; across three models and 1,000 questions, my thesis measured 15–27% more.
      </p>
    </div>
  );
}

/* ---------- Fig. 02 — where in the chain I intervened ---------- */

const CHAIN = [
  { title: "Model makers", line: "Train the tokenizer, mostly on English text", tag: "Existing fixes" },
  { title: "APIs & businesses", line: "Charge for every token in and out", tag: "Existing fixes" },
  { title: "Apps & interfaces", line: "Where a person forms their question", tag: "Where I intervened", key: true },
  { title: "People", line: "Pay more for the same question in Hindi or Arabic" },
  { title: "Society", line: "Unequal cost, shorter memory, more energy" },
];

/** The chain a question passes through, with the layer MedQuery works on highlighted. */
export function InterventionChain() {
  return (
    <div>
      <ol className="relative">
        {CHAIN.map((c, i) => (
          <li key={c.title} className="relative pb-5 pl-14 last:pb-0">
            {/* connector */}
            {i < CHAIN.length - 1 && <span aria-hidden className="absolute top-10 bottom-0 left-[19px] w-0.5 bg-border" />}
            <span
              className={cn(
                "absolute top-1 left-0 grid size-10 place-items-center rounded-full border-2 border-border font-mono text-sm font-bold",
                c.key ? "bg-main" : "bg-secondary-background",
              )}
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div
              className={cn(
                "rounded-base border-2 border-border px-4 py-3",
                c.key ? "bg-main shadow-shadow" : "bg-secondary-background",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-heading text-lg leading-tight tracking-[-0.02em]">{c.title}</p>
                {c.tag && (
                  <span
                    className={cn(
                      "rounded-[3px] border-2 border-border px-1.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wide",
                      c.key ? "bg-foreground text-chart-2" : "bg-background",
                    )}
                  >
                    {c.tag}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-sm leading-snug">{c.line}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 border-t-2 border-border pt-4 text-sm leading-snug text-foreground/80">
        Existing fixes work deep inside the system: new vocabularies, compressing text, reusing instructions. MedQuery works at the one layer people touch.
      </p>
    </div>
  );
}
