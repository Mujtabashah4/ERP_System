import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExportDataButton } from "@/components/settings/export-data-button";

const BUDGET_BYTES = 500 * 1024 * 1024;
const ALERT_BYTES = 400 * 1024 * 1024;

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type BackupMetadata = { completed_at: string; filename: string; size_bytes: number };

/**
 * scripts/backup.mjs (run weekly by .github/workflows/backup.yml, spec
 * §12.4) overwrites this file on every successful run — absence just means
 * the workflow has never completed in this environment (e.g. local dev, or
 * production before its secrets are configured), not an error.
 */
async function getLastBackup(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<BackupMetadata | null> {
  const { data, error } = await supabase.storage.from("db-backups").download("latest.json");
  if (error || !data) return null;
  try {
    return JSON.parse(await data.text()) as BackupMetadata;
  } catch {
    return null;
  }
}

export async function DataTab() {
  const t = await getTranslations("Settings");
  const supabase = await createClient();
  const [{ data: dbSizeBytes }, lastBackup] = await Promise.all([
    supabase.rpc("get_db_size"),
    getLastBackup(supabase),
  ]);
  const used = dbSizeBytes ?? 0;
  const pct = Math.min(100, (used / BUDGET_BYTES) * 100);
  const overAlert = used >= ALERT_BYTES;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("data.exportTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            {t("data.exportDescription")}
          </p>
          <ExportDataButton />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("data.storageTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full ${overAlert ? "bg-expense" : "bg-primary"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {t("data.storageUsage", { used: formatMb(used), total: formatMb(BUDGET_BYTES) })}
            {overAlert ? t("data.storageAlert") : ""}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("data.backupsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {lastBackup ? (
            <p className="text-sm text-muted-foreground">
              {t("data.lastBackup", {
                timestamp: new Date(lastBackup.completed_at).toLocaleString("en-PK", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Karachi",
                }),
                size: formatMb(lastBackup.size_bytes),
              })}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">{t("data.backupsNotice")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
