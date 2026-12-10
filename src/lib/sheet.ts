import "server-only";

/**
 * Talks to the Google Apps Script web app attached to Prabhanshu's private
 * Google Sheet (see integrations/google-sheet/README.md).
 *
 * Needs two environment variables (set them in Vercel → Settings →
 * Environment Variables):
 *   SHEET_WEBHOOK_URL  the web app URL from Apps Script (…/exec)
 *   SHEET_SECRET       any long random string, the same one set in the script
 */
const URL = process.env.SHEET_WEBHOOK_URL;
const SECRET = process.env.SHEET_SECRET;

export const sheetReady = Boolean(URL && SECRET);

type SheetReply = { ok?: boolean; count?: number; error?: string };

export async function sheetCount(): Promise<number | null> {
  if (!URL || !SECRET) return null;
  const res = await fetch(`${URL}?secret=${encodeURIComponent(SECRET)}`, { cache: "no-store", redirect: "follow" });
  const body = (await res.json().catch(() => ({}))) as SheetReply;
  return typeof body.count === "number" ? body.count : null;
}

export async function sheetAppend(type: "run" | "feedback", row: Record<string, unknown>): Promise<SheetReply> {
  if (!URL || !SECRET) throw new Error("The feedback sheet isn’t connected yet.");
  const res = await fetch(URL, {
    method: "POST",
    // text/plain keeps Apps Script happy (no preflight, body arrives intact)
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: SECRET, type, row }),
    cache: "no-store",
    redirect: "follow",
  });
  const body = (await res.json().catch(() => ({}))) as SheetReply;
  if (!res.ok || body.error) throw new Error(body.error ?? `Sheet replied ${res.status}`);
  return body;
}

/** Small helpers to keep what reaches the sheet tidy. */
export const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n).trim() : "");
export const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
