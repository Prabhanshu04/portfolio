import { connection } from "next/server";
import { SheetError, sheetCount } from "@/lib/sheet";

/**
 * Setup check for the private sheet. Open /api/tester/check on the live site:
 * it says whether the connection works and, if not, exactly what to fix.
 * It never shows the URL or the secret.
 */
export async function GET() {
  await connection();
  try {
    const count = await sheetCount();
    return Response.json({ ok: true, message: "Connected. The sheet answered.", count });
  } catch (err) {
    if (err instanceof SheetError) return Response.json({ ok: false, problem: err.code, fix: err.message });
    return Response.json({ ok: false, problem: "unknown", fix: "Unexpected error. Check the Vercel function logs." });
  }
}
