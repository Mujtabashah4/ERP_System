import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AttendanceGrid } from "@/components/attendance/attendance-grid";

function todayKarachi(): string {
  // Asia/Karachi is UTC+5, no DST — good enough without pulling in a TZ lib
  // for the one thing we need (today's date string for the default view).
  const now = new Date(Date.now() + 5 * 60 * 60 * 1000);
  return now.toISOString().slice(0, 10);
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  await requirePagePermission("attendance.read");
  const t = await getTranslations("Attendance");
  const { date } = await searchParams;
  const attDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayKarachi();

  const supabase = await createClient();

  const [{ data: employees }, { data: attendance }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, emp_code, full_name, designation, photo_url")
      .eq("employment_status", "active")
      .order("full_name"),
    supabase
      .from("attendance")
      .select("employee_id, status, overtime_hours, note")
      .eq("att_date", attDate),
  ]);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("subtitle")}</p>
      </div>
      <AttendanceGrid
        attDate={attDate}
        employees={employees ?? []}
        existing={attendance ?? []}
      />
    </div>
  );
}
