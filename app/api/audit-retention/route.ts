import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const RETENTION_MONTHS = 18;

/**
 * Monthly job (spec §4.9): archives audit_logs rows older than 18 months to
 * a JSON file in the private audit-archives Storage bucket, then deletes
 * those rows — protects the 500 MB free-tier DB budget (§12.2) from
 * unbounded audit-log growth. Auth'd via the same shared-secret pattern as
 * app/api/keep-alive: this route has no human caller, only a scheduler.
 *
 * NOTE: the GitHub Actions cron that drove this was removed (it failed on
 * every run — no CRON_SECRET/APP_URL secrets in the repo). Needs an
 * external scheduler, or the workflow re-added, once deployed. See README.
 */
export async function GET(request: NextRequest) {
  const secret = request.headers.get("x-cron-secret") ?? request.nextUrl.searchParams.get("secret");

  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ status: "unauthorized" }, { status: 401 });
  }

  const supabase = createAdminClient();

  const cutoff = new Date();
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  const cutoffIso = cutoff.toISOString();

  const { data: rows, error: selectError } = await supabase
    .from("audit_logs")
    .select("*")
    .lt("created_at", cutoffIso)
    .order("created_at", { ascending: true });

  if (selectError) {
    return NextResponse.json({ status: "error", message: selectError.message }, { status: 500 });
  }

  if (!rows || rows.length === 0) {
    return NextResponse.json({ status: "ok", archived_count: 0, cutoff: cutoffIso });
  }

  const archivePath = `audit-log-archive-${new Date().toISOString().slice(0, 10)}-${Date.now()}.json`;
  const payload = JSON.stringify({ cutoff: cutoffIso, archived_at: new Date().toISOString(), rows });

  const { error: uploadError } = await supabase.storage
    .from("audit-archives")
    .upload(archivePath, payload, { contentType: "application/json" });

  if (uploadError) {
    return NextResponse.json({ status: "error", message: uploadError.message }, { status: 500 });
  }

  const ids = rows.map((r) => r.id);
  const { error: deleteError } = await supabase.from("audit_logs").delete().in("id", ids);

  if (deleteError) {
    // The archive already landed in Storage even though the DB rows are
    // still there — a retry would just write a second, overlapping
    // archive file rather than losing data, but flag this run as failed
    // rather than claiming success.
    return NextResponse.json(
      { status: "error", message: deleteError.message, archived_count: rows.length, archive_path: archivePath },
      { status: 500 }
    );
  }

  return NextResponse.json({
    status: "ok",
    archived_count: rows.length,
    archive_path: archivePath,
    cutoff: cutoffIso,
  });
}
