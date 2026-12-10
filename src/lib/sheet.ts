import "server-only";

/**
 * Talks to the Google Apps Script web app attached to Prabhanshu's private
 * Google Sheet (see integrations/google-sheet/README.md).
 *
 * Needs two environment variables (Vercel → Settings → Environment Variables):
 *   SHEET_WEBHOOK_URL  the web app URL from Apps Script (…/exec)
 *   SHEET_SECRET       any long random string, the same one set in the script
 */
const URL = process.env.SHEET_WEBHOOK_URL?.trim();
const SECRET = process.env.SHEET_SECRET?.trim();

export const sheetReady = Boolean(URL && SECRET);

type SheetReply = { ok?: boolean; count?: number; error?: string };

/** A setup problem, with a plain explanation of how to fix it. */
export class SheetError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function call(init?: RequestInit, query = ""): Promise<SheetReply> {
  if (!URL || !SECRET) throw new SheetError("not-configured", "SHEET_WEBHOOK_URL or SHEET_SECRET is missing in Vercel. Add both, then redeploy.");
  let res: Response;
  try {
    res = await fetch(URL + query, { ...init, cache: "no-store", redirect: "follow" });
  } catch {
    throw new SheetError("unreachable", "Couldn’t reach the Apps Script URL. Check that it’s copied in full.");
  }
  const looksRight = /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec/.test(URL);
  const text = await res.text();
  let body: SheetReply | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    if (!looksRight) {
      throw new SheetError(
        "wrong-url",
        "SHEET_WEBHOOK_URL should be the Web app URL from Apps Script → Deploy → Manage deployments, like https://script.google.com/macros/s/…/exec (not the editor link, not /dev).",
      );
    }
    // Google sends an HTML page (sign-in or error) instead of JSON
    if (/accounts\.google\.com|ServiceLogin|sign in/i.test(text)) {
      throw new SheetError("access", "Google asked for a sign-in. In Apps Script → Deploy → Manage deployments → Edit, set “Who has access” to “Anyone”, then deploy a new version.");
    }
    if (/doGet|doPost|Script function not found/i.test(text)) {
      throw new SheetError("no-function", "The script has no doGet/doPost. Paste all of Code.gs, save, and deploy a new version.");
    }
    throw new SheetError(
      "not-json",
      `The script replied with a page instead of data (HTTP ${res.status}). Usually the code changed without a new deployment: Deploy → Manage deployments → Edit → Version: New version → Deploy.`,
    );
  }
  if (body?.error === "unauthorised") {
    throw new SheetError(
      "secret",
      "The secret doesn’t match. In Apps Script → Project Settings → Script properties, SECRET must be exactly the same as SHEET_SECRET in Vercel (no spaces). Redeploy Vercel after changing it.",
    );
  }
  if (body?.error) throw new SheetError("script", `The script said: ${body.error}`);
  if (!res.ok) throw new SheetError("http", `The script replied HTTP ${res.status}.`);
  return body ?? {};
}

export async function sheetCount(): Promise<number | null> {
  const body = await call(undefined, `?secret=${encodeURIComponent(SECRET ?? "")}`);
  return typeof body.count === "number" ? body.count : null;
}

export async function sheetAppend(type: "run" | "feedback", row: Record<string, unknown>): Promise<SheetReply> {
  return call({
    method: "POST",
    // text/plain keeps Apps Script happy (no preflight, body arrives intact)
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: SECRET, type, row }),
  });
}

/** Small helpers to keep what reaches the sheet tidy. */
export const clip = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n).trim() : "");
export const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0);
