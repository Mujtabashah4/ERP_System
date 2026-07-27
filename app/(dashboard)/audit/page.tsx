import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AuditEntry, type AuditRow } from "@/components/audit-entry";
import { AuditFilters } from "@/components/audit/audit-filters";
import { Button } from "@/components/ui/button";

const PAGE_SIZE = 25;

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string; user?: string; from?: string; to?: string; record?: string; page?: string }>;
}) {
  await requirePagePermission("audit.read");
  const t = await getTranslations("Audit");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const supabase = await createClient();

  let query = supabase
    .from("audit_logs")
    .select("id, table_name, record_id, action, old_data, new_data, changed_fields, created_at, changed_by_user:profiles(full_name)", {
      count: "exact",
    })
    .order("created_at", { ascending: false });

  if (params.table) query = query.eq("table_name", params.table);
  if (params.user) query = query.eq("changed_by", params.user);
  if (params.from) query = query.gte("created_at", `${params.from}T00:00:00Z`);
  if (params.to) query = query.lte("created_at", `${params.to}T23:59:59Z`);
  if (params.record) query = query.eq("record_id", params.record);

  const from = (page - 1) * PAGE_SIZE;
  const [{ data: rows, count, error }, { data: userRows }] = await Promise.all([
    query.range(from, from + PAGE_SIZE - 1).returns<AuditRow[]>(),
    supabase.from("audit_logs").select("changed_by, changed_by_user:profiles(full_name)").limit(2000),
  ]);

  const users = Array.from(
    new Map(
      (userRows ?? [])
        .filter((r) => r.changed_by)
        .map((r) => [r.changed_by as string, r.changed_by_user?.full_name ?? t("unknownUser")])
    ).entries()
  )
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalPages = count ? Math.ceil(count / PAGE_SIZE) : 1;

  function pageHref(targetPage: number): string {
    const next = new URLSearchParams();
    if (params.table) next.set("table", params.table);
    if (params.user) next.set("user", params.user);
    if (params.from) next.set("from", params.from);
    if (params.to) next.set("to", params.to);
    if (params.record) next.set("record", params.record);
    next.set("page", String(targetPage));
    return `/audit?${next.toString()}`;
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>

      <AuditFilters users={users} />

      {error ? (
        <p className="text-sm text-destructive">{t("errorLoading", { message: error.message })}</p>
      ) : (rows ?? []).length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {t("noEntries")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {(rows ?? []).map((row) => (
            <AuditEntry key={row.id} row={row} showTable />
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t("pagination", { page, totalPages, count: count ?? 0 })}
        </p>
        <div className="flex gap-2">
          {page <= 1 ? (
            <Button variant="outline" size="sm" disabled>
              {t("previous")}
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page - 1)}>{t("previous")}</Link>
            </Button>
          )}
          {page >= totalPages ? (
            <Button variant="outline" size="sm" disabled>
              {t("next")}
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href={pageHref(page + 1)}>{t("next")}</Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
