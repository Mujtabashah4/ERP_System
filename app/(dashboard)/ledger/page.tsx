import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, todayKarachi, type LedgerView } from "@/lib/ledger-period";
import { parseLedgerFilters } from "@/lib/ledger-filters";
import { LedgerPageClient, type LedgerTab } from "@/components/ledger/ledger-page-client";

type LedgerSearchParams = {
  view?: string;
  date?: string;
  category?: string;
  method?: string;
  enteredBy?: string;
  minAmount?: string;
  maxAmount?: string;
  q?: string;
};

export default async function LedgerPage({
  searchParams,
}: {
  searchParams: Promise<LedgerSearchParams>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Ledger");
  const rawParams = await searchParams;
  const { view: rawView, date: rawDate } = rawParams;
  const tab: LedgerTab = rawView === "analytics" ? "analytics" : (["day", "week", "month", "year"].includes(rawView ?? "") ? (rawView as LedgerView) : "day");
  const referenceDate = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayKarachi();
  const filters = parseLedgerFilters(rawParams);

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
        receiptUrls={{}}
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
  let entriesQuery = supabase
    .from("ledger_entries")
    .select(
      "id, entry_date, kind, amount, payment_method, party, description, is_voided, void_reason, source, attachment_url, ledger_categories(name, color), profiles!entered_by(full_name), voided_by_profile:profiles!voided_by(full_name)"
    )
    .gte("entry_date", start)
    .lt("entry_date", end);

  if (filters.categoryId) entriesQuery = entriesQuery.eq("category_id", filters.categoryId);
  if (filters.method) entriesQuery = entriesQuery.eq("payment_method", filters.method);
  if (filters.enteredBy) entriesQuery = entriesQuery.eq("entered_by", filters.enteredBy);
  if (filters.minAmount !== undefined) entriesQuery = entriesQuery.gte("amount", filters.minAmount);
  if (filters.maxAmount !== undefined) entriesQuery = entriesQuery.lte("amount", filters.maxAmount);
  if (filters.q) {
    const safeQ = filters.q.replace(/[,()%]/g, "");
    entriesQuery = entriesQuery.or(`party.ilike.%${safeQ}%,description.ilike.%${safeQ}%`);
  }

  const [{ data: entries }, { data: enteredByRows }] = await Promise.all([
    entriesQuery
      .order("entry_date", { ascending: tab === "day" })
      .order("created_at", { ascending: tab === "day" }),
    supabase.from("ledger_entries").select("entered_by, profiles!entered_by(full_name)").limit(1000),
  ]);

  const enteredByOptions = Array.from(
    new Map((enteredByRows ?? []).map((r) => [r.entered_by, r.profiles?.full_name ?? t("unknownUser")])).entries()
  )
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const filterCategories = categoriesWithRank
    .map((c) => ({ id: c.id, name: c.name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // attachment_url is a private Storage path (0019_ledger_receipts_storage.
  // sql), not a public URL — batch-sign every entry's receipt in one call
  // rather than one createSignedUrl() per row.
  const receiptPaths = (entries ?? []).map((e) => e.attachment_url).filter((p): p is string => Boolean(p));
  let receiptUrls: Record<string, string> = {};
  if (receiptPaths.length > 0) {
    const { data: signed } = await supabase.storage.from("ledger-receipts").createSignedUrls(receiptPaths, 3600);
    const pathToUrl = new Map((signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]));
    receiptUrls = Object.fromEntries(
      (entries ?? [])
        .filter((e) => e.attachment_url && pathToUrl.has(e.attachment_url))
        .map((e) => [e.id, pathToUrl.get(e.attachment_url as string) as string])
    );
  }

  return (
    <LedgerPageClient
      tab={tab}
      referenceDate={referenceDate}
      categories={categoriesWithRank}
      amountTypoThreshold={amountTypoThreshold}
      entries={entries ?? []}
      receiptUrls={receiptUrls}
      canWrite={canWrite}
      canVoid={canVoid}
      filterCategories={filterCategories}
      enteredByOptions={enteredByOptions}
    />
  );
}
