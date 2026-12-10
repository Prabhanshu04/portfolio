import { connection } from "next/server";
import { clip, num, sheetAppend } from "@/lib/sheet";

/** Saves a feedback form to the private sheet's "Feedback" tab. */
export async function POST(req: Request) {
  await connection();
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Bad request" }, { status: 400 });

  // Spam trap: real people never fill the hidden "website" field
  if (clip(body.website, 200)) return Response.json({ ok: true });

  const rating = typeof body.rating === "number" && body.rating >= 1 && body.rating <= 5 ? Math.round(body.rating) : "";
  const prefer = ["MedQuery", "Typing", "Either"].includes(body.prefer) ? body.prefer : "";
  const text = clip(body.text, 2000);
  if (!rating && !prefer && !text) return Response.json({ error: "Add a rating, a choice or a comment first." }, { status: 400 });

  const last = body.lastRun && typeof body.lastRun === "object" ? body.lastRun : null;
  try {
    await sheetAppend("feedback", {
      ease_1_to_5: rating,
      would_rather_use: prefer,
      comment: text,
      contact: clip(body.contact, 200),
      last_run_model: last ? clip(last.model, 120) : "",
      last_run_language: last ? clip(last.lang, 4) : "",
      last_run_a_billed: last ? num(last.aBilled) : "",
      last_run_b_billed: last ? num(last.bBilled) : "",
      last_run_a_vs_b_pct: last && typeof last.change === "number" ? last.change : "",
    });
    return Response.json({ ok: true });
  } catch (err) {
    // Setup details go to the logs (and /api/tester/check), not to visitors
    console.error("[tester/feedback]", err instanceof Error ? err.message : err);
    return Response.json({ error: "Couldn’t save your feedback right now. Please try again later." }, { status: 503 });
  }
}
