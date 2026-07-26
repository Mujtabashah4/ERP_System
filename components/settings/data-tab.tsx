import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ExportDataButton } from "@/components/settings/export-data-button";

const BUDGET_BYTES = 500 * 1024 * 1024;
const ALERT_BYTES = 400 * 1024 * 1024;

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function DataTab() {
  const supabase = await createClient();
  const { data: dbSizeBytes } = await supabase.rpc("get_db_size");
  const used = dbSizeBytes ?? 0;
  const pct = Math.min(100, (used / BUDGET_BYTES) * 100);
  const overAlert = used >= ALERT_BYTES;

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Export</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">
            Every table as CSV, zipped — your data, portable anytime.
          </p>
          <ExportDataButton />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Storage usage</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full ${overAlert ? "bg-expense" : "bg-primary"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="text-sm text-muted-foreground">
            {formatMb(used)} of {formatMb(BUDGET_BYTES)} used (Supabase free-tier budget)
            {overAlert ? " — approaching the limit, consider Supabase Pro." : ""}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Backups</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Automated weekly backups aren&apos;t configured for this environment yet — set up the
            GitHub Actions workflow from the spec (§12.4) once this project has a production
            deployment.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
