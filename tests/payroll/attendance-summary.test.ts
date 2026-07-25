import { describe, expect, it } from "vitest";
import { summarizeAttendance, type AttendanceSummaryRow } from "@/lib/payroll/attendance-summary";

function row(status: AttendanceSummaryRow["status"], overtime_hours = 0): AttendanceSummaryRow {
  return { status, overtime_hours };
}

describe("summarizeAttendance", () => {
  it("counts present days as 1 and half days as 0.5", () => {
    const summary = summarizeAttendance([row("present"), row("present"), row("half_day")], "monthly");
    expect(summary.daysPresent).toBe(2.5);
  });

  it("counts paid_leave separately from days present", () => {
    const summary = summarizeAttendance([row("present"), row("paid_leave")], "monthly");
    expect(summary.daysPresent).toBe(1);
    expect(summary.daysPaidLeave).toBe(1);
  });

  it("buckets both absent and unpaid_leave into daysUnpaid", () => {
    const summary = summarizeAttendance([row("absent"), row("unpaid_leave")], "monthly");
    expect(summary.daysUnpaid).toBe(2);
    expect(summary.daysPresent).toBe(0);
  });

  it("treats holiday as paid for monthly employees by default", () => {
    const summary = summarizeAttendance([row("holiday")], "monthly");
    expect(summary.daysPaidLeave).toBe(1);
    expect(summary.daysPresent).toBe(0);
    expect(summary.daysUnpaid).toBe(0);
  });

  it("treats holiday as unpaid-but-not-absent for daily-wage employees by default", () => {
    const summary = summarizeAttendance([row("holiday")], "daily");
    expect(summary.daysPaidLeave).toBe(0);
    expect(summary.daysPresent).toBe(0);
    expect(summary.daysUnpaid).toBe(0);
  });

  it("respects an explicit holiday policy override", () => {
    const summary = summarizeAttendance([row("holiday")], "daily", {
      paidForMonthly: true,
      paidForDaily: true,
    });
    expect(summary.daysPaidLeave).toBe(1);
  });

  it("sums overtime hours across all rows regardless of status", () => {
    const summary = summarizeAttendance(
      [row("present", 2), row("half_day", 1), row("absent", 0)],
      "monthly"
    );
    expect(summary.overtimeHours).toBe(3);
  });

  it("returns all zeros for an empty attendance set", () => {
    const summary = summarizeAttendance([], "monthly");
    expect(summary).toEqual({ daysPresent: 0, daysPaidLeave: 0, daysUnpaid: 0, overtimeHours: 0 });
  });
});
