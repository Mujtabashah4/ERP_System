import { createClient } from "@/lib/supabase/server";
import { maskCnic } from "@/lib/format";

type AuditRow = {
  id: number;
  action: "INSERT" | "UPDATE" | "DELETE";
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_fields: string[] | null;
  created_at: string;
  changed_by_user: { full_name: string } | null;
};

const MASKED_FIELDS = new Set(["cnic"]);
// Bookkeeping columns every table has — never meaningful to a human reading
// a diff, so drop them from the displayed field list.
const NOISE_FIELDS = new Set(["updated_at", "created_at"]);

function formatValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "empty";
  if (MASKED_FIELDS.has(field) && typeof value === "string") return maskCnic(value);
  if (typeof value === "boolean") return value ? "yes" : "no";
  return String(value);
}

function humanizeField(field: string): string {
  return field.replace(/_/g, " ");
}

/** Every record's own audit trail (spec §4.9) — human-readable diffs, not raw JSON. */
export async function AuditHistoryList({
  tableName,
  recordId,
}: {
  tableName: string;
  recordId: string;
}) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("audit_logs")
    .select("id, action, old_data, new_data, changed_fields, created_at, changed_by_user:profiles(full_name)")
    .eq("table_name", tableName)
    .eq("record_id", recordId)
    .order("created_at", { ascending: false })
    .returns<AuditRow[]>();

  if (error) {
    return <p className="text-sm text-destructive">Couldn&apos;t load history: {error.message}</p>;
  }

  if (!data || data.length === 0) {
    return <p className="text-sm text-muted-foreground">No history yet.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {data.map((row) => {
        const who = row.changed_by_user?.full_name ?? "System";
        const when = new Date(row.created_at).toLocaleString("en-PK", {
          dateStyle: "medium",
          timeStyle: "short",
        });

        return (
          <li key={row.id} className="rounded-lg border border-border bg-card p-4 text-sm">
            {row.action === "INSERT" ? (
              <p>
                <span className="font-medium">Created</span> by {who}, {when}
              </p>
            ) : row.action === "DELETE" ? (
              <p>
                <span className="font-medium">Deleted</span> by {who}, {when}
              </p>
            ) : (
              <div className="flex flex-col gap-1">
                {(row.changed_fields ?? [])
                  .filter((field) => !NOISE_FIELDS.has(field))
                  .map((field) => (
                  <p key={field}>
                    <span className="font-medium capitalize">{humanizeField(field)}</span>:{" "}
                    {formatValue(field, row.old_data?.[field])} →{" "}
                    {formatValue(field, row.new_data?.[field])}
                  </p>
                ))}
                <p className="text-xs text-muted-foreground">
                  changed by {who}, {when}
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
