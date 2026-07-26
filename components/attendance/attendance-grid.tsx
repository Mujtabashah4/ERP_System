"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { saveAttendance } from "@/lib/actions/attendance";
import { ATTENDANCE_STATUSES, type AttendanceRow } from "@/lib/validators/attendance";

type Employee = {
  id: string;
  emp_code: string;
  full_name: string;
  designation: string;
  photo_url: string | null;
};

type ExistingRow = {
  employee_id: string;
  // `attendance.status` is a `text ... check(...)` column, not a Postgres
  // enum, so the generated Supabase type is a plain string — narrowed via
  // the ATTENDANCE_STATUSES fallback in buildInitialState below.
  status: string;
  overtime_hours: number;
  note: string | null;
};

const QUICK_STATUSES: { value: (typeof ATTENDANCE_STATUSES)[number]; label: string }[] = [
  { value: "present", label: "P" },
  { value: "absent", label: "A" },
  { value: "half_day", label: "½" },
  { value: "paid_leave", label: "PL" },
  { value: "unpaid_leave", label: "UL" },
];

// Maps each status value to its translation key under the "Attendance.status"
// namespace — the quick-select buttons keep locale-invariant short codes
// (P/A/PL/UL) as their visible label, but expose the full localized status
// name via aria-label/title for accessibility and RTL/Urdu readers.
const STATUS_LABEL_KEY: Record<(typeof ATTENDANCE_STATUSES)[number], string> = {
  present: "status.present",
  absent: "status.absent",
  half_day: "status.halfDay",
  paid_leave: "status.paidLeave",
  unpaid_leave: "status.unpaidLeave",
  holiday: "status.holiday",
};

type RowState = { status: (typeof ATTENDANCE_STATUSES)[number]; overtime_hours: number; note: string };

function buildInitialState(employees: Employee[], existing: ExistingRow[]): Record<string, RowState> {
  const byEmployee = new Map(existing.map((row) => [row.employee_id, row]));
  const state: Record<string, RowState> = {};
  for (const emp of employees) {
    const row = byEmployee.get(emp.id);
    const status = ATTENDANCE_STATUSES.find((s) => s === row?.status) ?? "present";
    state[emp.id] = {
      status,
      overtime_hours: row?.overtime_hours ?? 0,
      note: row?.note ?? "",
    };
  }
  return state;
}

function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AttendanceGrid({
  attDate,
  employees,
  existing,
}: {
  attDate: string;
  employees: Employee[];
  existing: ExistingRow[];
}) {
  const router = useRouter();
  const t = useTranslations("Attendance");
  const [rows, setRows] = useState<Record<string, RowState>>(() =>
    buildInitialState(employees, existing)
  );
  const [pending, startTransition] = useTransition();

  const summary = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const row of Object.values(rows)) {
      counts[row.status] = (counts[row.status] ?? 0) + 1;
    }
    return counts;
  }, [rows]);

  function goToDate(next: string) {
    router.push(`/attendance?date=${next}`);
  }

  function markAllPresent() {
    setRows((prev) => {
      const next = { ...prev };
      for (const emp of employees) {
        next[emp.id] = { ...next[emp.id], status: "present" };
      }
      return next;
    });
  }

  function updateRow(employeeId: string, patch: Partial<RowState>) {
    setRows((prev) => ({ ...prev, [employeeId]: { ...prev[employeeId], ...patch } }));
  }

  function handleSave() {
    const payload: AttendanceRow[] = employees.map((emp) => ({
      employee_id: emp.id,
      status: rows[emp.id].status,
      overtime_hours: rows[emp.id].overtime_hours,
      note: rows[emp.id].note || undefined,
    }));

    startTransition(async () => {
      const result = await saveAttendance(attDate, payload);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(t("savedToast", { date: attDate }));
      }
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => goToDate(shiftDate(attDate, -1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <Input
            type="date"
            value={attDate}
            onChange={(e) => goToDate(e.target.value)}
            className="w-40"
          />
          <Button variant="outline" size="icon" onClick={() => goToDate(shiftDate(attDate, 1))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {t("presentCount", { present: summary.present ?? 0, total: employees.length })}
          </p>
          <Button variant="secondary" onClick={markAllPresent}>
            <CheckCheck className="size-4" />
            {t("markAllPresent")}
          </Button>
          <Button onClick={handleSave} disabled={pending}>
            {pending ? t("saving") : t("save")}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {employees.length === 0 ? (
          <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            {t("noActiveEmployees")}
          </p>
        ) : (
          employees.map((emp) => {
            const row = rows[emp.id];
            return (
              <div
                key={emp.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:gap-4"
              >
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium">{emp.full_name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {emp.emp_code} · {emp.designation}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_STATUSES.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => updateRow(emp.id, { status: option.value })}
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-md border text-sm font-semibold transition-colors",
                        row.status === option.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      )}
                      aria-pressed={row.status === option.value}
                      aria-label={t(STATUS_LABEL_KEY[option.value])}
                      title={t(STATUS_LABEL_KEY[option.value])}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs text-muted-foreground" htmlFor={`ot-${emp.id}`}>
                    {t("otHoursLabel")}
                  </label>
                  <Input
                    id={`ot-${emp.id}`}
                    type="number"
                    min="0"
                    max="12"
                    step="0.5"
                    value={row.overtime_hours}
                    onChange={(e) =>
                      updateRow(emp.id, { overtime_hours: Number(e.target.value) || 0 })
                    }
                    className="w-20"
                  />
                </div>

                <Input
                  placeholder={t("notePlaceholder")}
                  value={row.note}
                  onChange={(e) => updateRow(emp.id, { note: e.target.value })}
                  className="sm:w-48"
                />
              </div>
            );
          })
        )}
      </div>

      {employees.length > 0 ? (
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={pending}>
            {pending ? t("saving") : t("save")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
