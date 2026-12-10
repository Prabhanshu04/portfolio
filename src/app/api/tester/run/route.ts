import { connection } from "next/server";
import { clip, num, sheetAppend, sheetReady } from "@/lib/sheet";

/**
 * Logs one finished test: token numbers only. The question, keywords and
 * API key never reach this server.
 */
export async function POST(req: Request) {
  await connection();
  if (!sheetReady) return Response.json({ count: null });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Bad request" }, { status: 400 });

  const a = body.a ?? {};
  const b = body.b ?? {};
  const aBilled = Math.max(0, num(a.input) - num(a.cached));
  const bBilled = Math.max(0, num(b.input) - num(b.cached));
  try {
    const reply = await sheetAppend("run", {
      model: clip(body.model, 120),
      language: clip(body.lang, 4),
      intent: clip(body.intent, 40),
      axes_on: num(body.axes),
      keywords: num(body.keywords),
      a_input: num(a.input),
      a_cached: num(a.cached),
      a_billed: aBilled,
      a_output: num(a.output),
      a_ms: num(a.ms),
      b_input: num(b.input),
      b_cached: num(b.cached),
      b_billed: bBilled,
      b_output: num(b.output),
      b_ms: num(b.ms),
      a_vs_b_pct: bBilled ? Math.round(((aBilled - bBilled) / bBilled) * 1000) / 10 : 0,
    });
    return Response.json({ count: reply.count ?? null });
  } catch (err) {
    console.error("[tester/run]", err instanceof Error ? err.message : err);
    return Response.json({ count: null });
  }
}
