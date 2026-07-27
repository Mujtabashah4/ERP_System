import { getTranslations } from "next-intl/server";
import { maskCnic, maskPhone } from "@/lib/format";

export type AuditRow = {
  id: number;
  table_name?: string;
  record_id?: string | null;
  action: "INSERT" | "UPDATE" | "DELETE";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  created_at: string;
  changed_by_user: { full_name: string } | null;
};

// Bookkeeping columns every table has — never meaningful to a human reading
// a diff, so drop them from the displayed field list.
const NOISE_FIELDS = new Set(["updated_at", "created_at"]);

function formatValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (field === "cnic" && typeof value === "string") return maskCnic(value);
  if (field === "phone" && typeof value === "string") return maskPhone(value);
  if (typeof value === "boolean") return value ? "yes" : "no";
  return String(value);
}

function humanizeField(field: string): string {
  return field.replace(/_/g, " ");
}

/** One audit_logs row as a human-readable diff (spec §4.9) — shared by the per-record History tab and the /audit page. */
export async function AuditEntry({ row, showTable = false }: { row: AuditRow; showTable?: boolean }) {
  const t = await getTranslations("Audit");
  const who = row.changed_by_user?.full_name ?? t("system");
  const when = new Date(row.created_at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
  const tablePrefix = showTable && row.table_name ? `${row.table_name} — ` : "";

  return (
    <li className="rounded-lg border border-border bg-card p-4 text-sm">
      {row.action === "INSERT" ? (
        <p>
          {tablePrefix}
          <span className="font-medium">{t("created")}</span> {t("byAt", { who, when })}
        </p>
      ) : row.action === "DELETE" ? (
        <p>
          {tablePrefix}
          <span className="font-medium">{t("deleted")}</span> {t("byAt", { who, when })}
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          {tablePrefix ? <p className="text-xs font-medium text-muted-foreground">{tablePrefix.replace(" — ", "")}</p> : null}
          {(row.changed_fields ?? [])
            .filter((field) => !NOISE_FIELDS.has(field))
            .map((field) => (
              <p key={field}>
                <span className="font-medium capitalize">{humanizeField(field)}</span>:{" "}
                {formatValue(field, row.old_data?.[field])} → {formatValue(field, row.new_data?.[field])}
              </p>
            ))}
          <p className="text-xs text-muted-foreground">
            {t("changedByAt", { who, when })}
          </p>
        </div>
      )}
    </li>
  );
}
