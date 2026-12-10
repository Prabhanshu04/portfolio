import { connection } from "next/server";
import { sheetCount } from "@/lib/sheet";

/** How many times the tester has been run (rows in the "Runs" tab). */
export async function GET() {
  await connection(); // always fresh, never prerendered
  try {
    return Response.json({ count: await sheetCount() });
  } catch {
    return Response.json({ count: null });
  }
}
