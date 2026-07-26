import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, todayKarachi, type LedgerView } from "@/lib/ledger-period";
import { LedgerPageClient, type LedgerTab } from "@/components/ledger/ledger-page-client";

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; date?: string }>;
}) {
  const user = await requireUser();
  const { view: rawView, date: rawDate } = await searchParams;
  const tab: LedgerTab = rawView === "analytics" ? "analytics" : (["day", "week", "month", "year"].includes(rawView ?? "") ? (rawView as LedgerView) : "day");
  const referenceDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayKarachi();

  const supabase = await createClient();
  const canWrite = hasPermission(user.role, "ledger.write");
  const canVoid = hasPermission(user.role, "ledger.delete");

  const [{ data: categories }, { data: recentEntries }, { data: orgSettings }] = await Promise.all([
    supabase
      .from("ledger_categories")
      .select("id, name, name_ur, kind, color, sort_order")
      .is("deleted_at", null)
      .order("sort_order"),
    supabase
      .from("ledger_entries")
      .select("category_id")
      .eq("is_voided", false)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("org_settings").select("amount_typo_threshold").eq("id", 1).single(),
  ]);

  const usageCount = new Map<string, number>();
  for (const row of recentEntries ?? []) {
    usageCount.set(row.category_id, (usageCount.get(row.category_id) ?? 0) + 1);
  }
  const categoriesWithRank = (categories ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    name_ur: c.name_ur,
    kind: c.kind,
    color: c.color,
    usageRank: usageCount.has(c.id) ? -(usageCount.get(c.id) ?? 0) : c.sort_order,
  }));
  const amountTypoThreshold = orgSettings?.amount_typo_threshold ?? 500000;

  if (tab === "analytics") {
    const { start: rangeStart, end: monthEnd } = getPeriodRange("month", referenceDate);

    const [
      { data: categoryBreakdown },
      { data: dailyTrend },
      { data: monthOverMonth },
      { data: paymentSplit },
    ] = await Promise.all([
      supabase.rpc("ledger_category_breakdown", { p_start: rangeStart, p_end: monthEnd }),
      supabase.rpc("ledger_daily_trend", { p_start: rangeStart, p_end: monthEnd }),
      supabase.rpc("ledger_month_over_month", { p_months: 12 }),
      supabase.rpc("ledger_payment_method_split", { p_start: rangeStart, p_end: monthEnd }),
    ]);

    return (
      <LedgerPageClient
        tab={tab}
        referenceDate={referenceDate}
        categories={categoriesWithRank}
        amountTypoThreshold={amountTypoThreshold}
        entries={[]}
        canWrite={canWrite}
        canVoid={canVoid}
        analytics={{
          monthLabel: rangeStart,
          categoryBreakdown: categoryBreakdown ?? [],
          dailyTrend: dailyTrend ?? [],
          monthOverMonth: monthOverMonth ?? [],
          paymentSplit: paymentSplit ?? [],
        }}
      />
    );
  }

  const { start, end } = getPeriodRange(tab, referenceDate);
  const { data: entries } = await supabase
    .from("ledger_entries")
    .select(
      "id, entry_date, kind, amount, payment_method, party, description, is_voided, void_reason, source, ledger_categories(name, color), profiles!entered_by(full_name), voided_by_profile:profiles!voided_by(full_name)"
    )
    .gte("entry_date", start)
    .lt("entry_date", end)
    .order("entry_date", { ascending: tab === "day" })
    .order("created_at", { ascending: tab === "day" });

  return (
    <LedgerPageClient
      tab={tab}
      referenceDate={referenceDate}
      categories={categoriesWithRank}
      amountTypoThreshold={amountTypoThreshold}
      entries={entries ?? []}
      canWrite={canWrite}
      canVoid={canVoid}
    />
  );
}
