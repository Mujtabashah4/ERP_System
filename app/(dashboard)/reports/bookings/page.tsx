import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, todayKarachi } from "@/lib/ledger-period";
import { formatPkr } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BookingsReportFilters } from "@/components/reports/bookings-report-filters";
import { BookingsReportExport } from "@/components/reports/bookings-report-export";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  inquiry: "outline",
  confirmed: "secondary",
  advance_received: "secondary",
  in_production: "default",
  ready: "default",
  delivered: "default",
  completed: "default",
  cancelled: "destructive",
};

export default async function BookingsReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; status?: string; scheme?: string }>;
}) {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const params = await searchParams;
  const { start: defaultStart } = getPeriodRange("month", todayKarachi());
  const from = params.from || defaultStart;
  const to = params.to || todayKarachi();

  const supabase = await createClient();
  let query = supabase
    .from("bookings")
    .select("id, booking_no, status, subsidy_scheme, booking_date, total_amount, advance_amount, customers(name)")
    .is("deleted_at", null)
    .gte("booking_date", from)
    .lte("booking_date", to)
    .order("booking_date", { ascending: false });

  if (params.status) query = query.eq("status", params.status);
  if (params.scheme) query = query.eq("subsidy_scheme", params.scheme);

  const [{ data: bookingsData }, { data: org }] = await Promise.all([
    query,
    supabase.from("org_settings").select("org_name").eq("id", 1).single(),
  ]);

  const bookings = (bookingsData ?? []).map((b) => ({
    ...b,
    customer_name: (b.customers as unknown as { name: string } | null)?.name ?? "—",
  }));

  const byStatus = new Map<string, number>();
  const byScheme = new Map<string, number>();
  let totalAmount = 0;
  for (const b of bookings) {
    byStatus.set(b.status, (byStatus.get(b.status) ?? 0) + 1);
    byScheme.set(b.subsidy_scheme ?? "none", (byScheme.get(b.subsidy_scheme ?? "none") ?? 0) + 1);
    totalAmount += b.total_amount;
  }
  const periodLabel = `${from} to ${to}`;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("bookings.title")}</h1>
        <p className="text-muted-foreground">{t("bookings.description")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <BookingsReportFilters />
        <BookingsReportExport
          orgName={org?.org_name ?? "RK Engineering"}
          periodLabel={periodLabel}
          bookings={bookings}
          totalAmount={totalAmount}
          generatedBy={user.fullName}
        />
      </div>

      <div className="flex flex-wrap gap-4">
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t("bookings.stats.totalBookings")}</p>
          <p className="text-xl font-medium">{bookings.length}</p>
        </div>
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="text-xs text-muted-foreground">{t("bookings.stats.totalValue")}</p>
          <p className="text-xl font-medium">{formatPkr(totalAmount)}</p>
        </div>
        {[...byStatus.entries()].map(([status, count]) => (
          <div key={status} className="rounded-lg border border-border bg-card p-3">
            <p className="text-xs text-muted-foreground capitalize">{t(`bookings.status.${status}`)}</p>
            <p className="text-xl font-medium">{count}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("bookings.columns.bookingNo")}</TableHead>
              <TableHead>{t("bookings.columns.customer")}</TableHead>
              <TableHead>{t("bookings.columns.date")}</TableHead>
              <TableHead>{t("bookings.columns.status")}</TableHead>
              <TableHead>{t("bookings.columns.scheme")}</TableHead>
              <TableHead className="text-right">{t("bookings.columns.total")}</TableHead>
              <TableHead className="text-right">{t("bookings.columns.advance")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  {t("bookings.noBookings")}
                </TableCell>
              </TableRow>
            ) : (
              bookings.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>{b.booking_no}</TableCell>
                  <TableCell>{b.customer_name}</TableCell>
                  <TableCell>{b.booking_date}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[b.status] ?? "outline"}>{t(`bookings.status.${b.status}`)}</Badge>
                  </TableCell>
                  <TableCell>{b.subsidy_scheme ?? "none"}</TableCell>
                  <TableCell className="text-right">{formatPkr(b.total_amount)}</TableCell>
                  <TableCell className="text-right">{formatPkr(b.advance_amount)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
