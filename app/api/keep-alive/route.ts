import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/**
 * Meant to be hit every 6h (spec §12.3) so the free-tier Supabase project
 * doesn't pause after 7 days of inactivity. Auth'd via a shared secret
 * rather than a user session: this route has no human caller.
 *
 * NOTE: the GitHub Actions cron half of that was removed (it failed on
 * every run — no APP_URL/CRON_SECRET secrets in the repo), leaving
 * UptimeRobot as the only trigger. Re-add it once deployed. See README.
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("x-cron-secret") ?? request.nextUrl.searchParams.get("secret");

  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase.from("org_settings").select("id").limit(1).single();

  if (error) {
    return NextResponse.json({ status: "error", message: error.message }, { status: 503 });
  }

  return NextResponse.json({ status: "ok", at: new Date().toISOString() });
}
