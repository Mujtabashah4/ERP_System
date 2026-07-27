import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, formatPeriodLabel, todayKarachi } from "@/lib/ledger-period";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportMonthNav } from "@/components/reports/report-month-nav";
import { AttendanceReportExport } from "@/components/reports/attendance-report-export";

function resolveMonth(month: string | undefined): string {
  if (month && /^\d{4}-\d{2}-01$/.test(month)) return month;
  return getPeriodRange("month", todayKarachi()).start;
}

type Summary = {
  employee_id: string;
  emp_code: string;
  full_name: string;
  present: number;
  absent: number;
  half_day: number;
  paid_leave: number;
  unpaid_leave: number;
  holiday: number;
  overtime_hours: number;
  attendanceRate: number | null;
};

export default async function AttendanceReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const { month } = await searchParams;
  const periodMonth = resolveMonth(month);
  const periodLabel = formatPeriodLabel("month", periodMonth);
  const { start, end } = getPeriodRange("month", periodMonth);

  const supabase = await createClient();
  const [{ data: employees }, { data: attendance }, { data: org }] = await Promise.all([
    supabase.from("employees").select("id, emp_code, full_name").order("full_name"),
    supabase
      .from("attendance")
      .select("employee_id, status, overtime_hours")
      .gte("att_date", start)
      .lt("att_date", end),
    supabase.from("org_settings").select("org_name").eq("id", 1).single(),
  ]);

  const rows: Summary[] = (employees ?? []).map((e) => {
    const own = (attendance ?? []).filter((a) => a.employee_id === e.id);
    const count = (status: string) => own.filter((a) => a.status === status).length;
    const present = count("present");
    const absent = count("absent");
    const half_day = count("half_day");
    const paid_leave = count("paid_leave");
    const unpaid_leave = count("unpaid_leave");
    const holiday = count("holiday");
    const overtime_hours = own.reduce((sum, a) => sum + a.overtime_hours, 0);
    const markedDays = own.length - holiday;
    const attendanceRate = markedDays > 0 ? ((present + half_day * 0.5) / markedDays) * 100 : null;
    return {
      employee_id: e.id,
      emp_code: e.emp_code,
      full_name: e.full_name,
      present,
      absent,
      half_day,
      paid_leave,
      unpaid_leave,
      holiday,
      overtime_hours,
      attendanceRate,
    };
  });

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("attendance.title")}</h1>
        <p className="text-muted-foreground">{t("attendance.description")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReportMonthNav baseHref="/reports/attendance" periodMonth={periodMonth} />
        <AttendanceReportExport
          orgName={org?.org_name ?? "RK Engineering"}
          periodLabel={periodLabel}
          rows={rows}
          generatedBy={user.fullName}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("attendance.columns.employee")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.present")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.absent")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.halfDay")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.paidLeave")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.unpaidLeave")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.overtimeHours")}</TableHead>
              <TableHead className="text-right">{t("attendance.columns.attendanceRate")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  {t("attendance.noEmployees")}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.employee_id}>
                  <TableCell>
                    {r.full_name} <span className="text-muted-foreground">({r.emp_code})</span>
                  </TableCell>
                  <TableCell className="text-right">{r.present}</TableCell>
                  <TableCell className="text-right">{r.absent}</TableCell>
                  <TableCell className="text-right">{r.half_day}</TableCell>
                  <TableCell className="text-right">{r.paid_leave}</TableCell>
                  <TableCell className="text-right">{r.unpaid_leave}</TableCell>
                  <TableCell className="text-right">{r.overtime_hours.toFixed(1)}</TableCell>
                  <TableCell className="text-right font-medium">
                    {r.attendanceRate === null ? "—" : `${r.attendanceRate.toFixed(1)}%`}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
