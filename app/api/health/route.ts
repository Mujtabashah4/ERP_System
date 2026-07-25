import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Unauthenticated by design (spec §7.4, §7.2) — polled by UptimeRobot every
 * 5 minutes. Checks DB reachability with the cheapest real query available:
 * counting the org_settings singleton row.
 */
export async function GET() {
  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from("org_settings").select("id").limit(1).single();

    if (error) {
      return NextResponse.json({ status: "error", db: false, message: error.message }, { status: 503 });
    }

    return NextResponse.json({ status: "ok", db: true });
  } catch (err) {
    return NextResponse.json(
      { status: "error", db: false, message: err instanceof Error ? err.message : "Unknown error" },
      { status: 503 }
    );
  }
}
