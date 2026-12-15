"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { MedQueryPanel } from "@/components/tester/medquery-panel";
import { buttonClass } from "@/components/ui/button";
import { EXAMPLE, type MedQueryState } from "@/content/medquery";

/**
 * Fig. 04 — the real MedQuery interface, live in the pop-up. Same component
 * as the test page, starting from the thesis example. No model is called.
 */
export function MedQueryDemo({ testHref }: { testHref?: string }) {
  const [q, setQ] = useState<MedQueryState>(EXAMPLE.query);
  return (
    <div>
      <MedQueryPanel
        q={q}
        setQ={setQ}
        header={
          <div className="flex w-full flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-wide">Try it · live</p>
              <p className="font-heading text-2xl tracking-[-0.03em]">MedQuery</p>
            </div>
            <button type="button" onClick={() => setQ(EXAMPLE.query)} className={buttonClass("neutral", "sm")}>
              <RotateCcw className="size-3.5" /> Reset
            </button>
          </div>
        }
      />
      <p className="mt-4 text-sm leading-snug">
        Drag the points, switch axes, add a keyword: the code at the bottom is all the model receives.
        {testHref && (
          <>
            {" "}
            <a href={testHref} className="font-bold underline decoration-2 underline-offset-4 hover:bg-main">
              Run it against a real model ↗
            </a>
          </>
        )}
      </p>
    </div>
  );
}
