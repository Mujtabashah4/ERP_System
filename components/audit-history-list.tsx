import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { AuditEntry, type AuditRow } from "@/components/audit-entry";

/** Every record's own audit trail (spec §4.9) — human-readable diffs, not raw JSON. */
export async function AuditHistoryList({
  tableName,
  recordId,
}: {
  tableName: string;
  recordId: string;
}) {
  const t = await getTranslations("Audit");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, action, old_data, new_data, changed_fields, created_at, changed_by_user:profiles(full_name)")
    .eq("table_name", tableName)
    .eq("record_id", recordId)
    .order("created_at", { ascending: false })
    .returns<AuditRow[]>();

  if (error) {
    return <p className="text-sm text-destructive">{t("errorLoadingHistory", { message: error.message })}</p>;
  }

  if (!data || data.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("noHistory")}</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {data.map((row) => (
        <AuditEntry key={row.id} row={row} />
      ))}
    </ul>
  );
}
