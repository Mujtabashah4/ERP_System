import { NextResponse, type NextRequest } from "next/server";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, todayKarachi, type LedgerView } from "@/lib/ledger-period";
import { parseLedgerFilters } from "@/lib/ledger-filters";

export const dynamic = "force-dynamic";

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export async function GET(request: NextRequest) {
  try {
    await requirePermission("ledger.read");
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const params = request.nextUrl.searchParams;
  const rawView = params.get("view") ?? "";
  const view: LedgerView = (["day", "week", "month", "year"] as const).includes(rawView as LedgerView)
    ? (rawView as LedgerView)
    : "day";
  const rawDate = params.get("date") ?? "";
  const referenceDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : todayKarachi();
  const { start, end } = getPeriodRange(view, referenceDate);
  const filters = parseLedgerFilters(Object.fromEntries(params));

  const supabase = await createClient();
  let query = supabase
    .from("ledger_entries")
    .select(
      "entry_date, kind, amount, payment_method, party, description, reference_no, is_voided, void_reason, ledger_categories(name), profiles!entered_by(full_name)"
    )
    .gte("entry_date", start)
    .lt("entry_date", end);

  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.method) query = query.eq("payment_method", filters.method);
  if (filters.enteredBy) query = query.eq("entered_by", filters.enteredBy);
  if (filters.minAmount !== undefined) query = query.gte("amount", filters.minAmount);
  if (filters.maxAmount !== undefined) query = query.lte("amount", filters.maxAmount);
  if (filters.q) {
    const safeQ = filters.q.replace(/[,()%]/g, "");
    query = query.or(`party.ilike.%${safeQ}%,description.ilike.%${safeQ}%`);
  }

  const { data: entries, error } = await query.order("entry_date").order("created_at");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const header = [
    "Date",
    "Kind",
    "Category",
    "Amount",
    "Payment Method",
    "Party",
    "Description",
    "Reference",
    "Entered By",
    "Status",
  ];
  const rows = (entries ?? []).map((e) => [
    e.entry_date,
    e.kind,
    e.ledger_categories?.name ?? "",
    String(e.amount),
    e.payment_method,
    e.party ?? "",
    e.description ?? "",
    e.reference_no ?? "",
    e.profiles?.full_name ?? "",
    e.is_voided ? `voided: ${e.void_reason ?? ""}` : "active",
  ]);

  const csv = [header, ...rows].map((row) => row.map((cell) => csvCell(String(cell))).join(",")).join("\n");

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledger-${view}-${referenceDate}.csv"`,
    },
  });
}
