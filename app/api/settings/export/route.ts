import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AUDITED_TABLES } from "@/lib/audit-tables";

export const dynamic = "force-dynamic";

// Full data export (spec §5.10 "Export all tables to CSV (zip)") reads via
// the admin client so it bypasses RLS entirely and includes soft-deleted
// rows — this is meant as a true ownership/backup copy of everything, not
// a role-scoped view. Access to the route itself is what's gated.
const EXPORT_TABLES = [...AUDITED_TABLES.map((t) => t.value), "audit_logs"] as const;

export async function GET() {
  try {
    await requirePermission("settings.manage");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const result: Record<string, unknown[]> = {};

  for (const table of EXPORT_TABLES) {
    const { data, error } = await admin.from(table).select("*");
    if (error) {
      return NextResponse.json({ error: `${table}: ${error.message}` }, { status: 500 });
    }
    result[table] = data ?? [];
  }

  return NextResponse.json(result);
}
