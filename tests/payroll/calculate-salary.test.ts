import { describe, expect, it } from "vitest";
import { calculateMonthlySalary, calculateDailyWageSalary } from "@/lib/payroll/calculate-salary";

describe("calculateMonthlySalary", () => {
  const base = {
    baseSalary: 45000,
    standardMonthlyDays: 26,
    standardDailyHours: 8,
    overtimeMultiplier: 1.5,
  };

  it("pays a full standard month exactly (modulo 2dp rounding of the daily rate)", () => {
    const result = calculateMonthlySalary({
      ...base,
      daysPresent: 26,
      daysPaidLeave: 0,
      overtimeHours: 0,
    });
    expect(result.dailyRate).toBe(1730.77);
    expect(result.paidDays).toBe(26);
    // 26 * 1730.77 — the 2dp-rounded daily rate recomposes to 45000.02,
    // not a clean 45000; that drift is the point of rounding intermediates
    // per spec §4.4, not a bug.
    expect(result.earnedBase).toBe(45000.02);
    expect(result.overtimeAmount).toBe(0);
    expect(result.grossPay).toBe(45000.02);
  });

  it("caps paid days at standard_monthly_days so a 31-day month never overpays", () => {
    const overpaidAttempt = calculateMonthlySalary({
      ...base,
      daysPresent: 31,
      daysPaidLeave: 0,
      overtimeHours: 0,
    });
    const fullMonth = calculateMonthlySalary({
      ...base,
      daysPresent: 26,
      daysPaidLeave: 0,
      overtimeHours: 0,
    });
    expect(overpaidAttempt.paidDays).toBe(26);
    expect(overpaidAttempt.earnedBase).toBe(fullMonth.earnedBase);
  });

  it("prorates for partial attendance plus paid leave", () => {
    const result = calculateMonthlySalary({
      ...base,
      daysPresent: 20,
      daysPaidLeave: 5,
      overtimeHours: 0,
    });
    expect(result.paidDays).toBe(25);
    expect(result.earnedBase).toBe(43269.25);
  });

  it("adds overtime at hourly_rate * multiplier", () => {
    const result = calculateMonthlySalary({
      ...base,
      daysPresent: 26,
      daysPaidLeave: 0,
      overtimeHours: 10,
    });
    expect(result.hourlyRate).toBe(216.35);
    expect(result.overtimeAmount).toBe(3245.25);
    expect(result.grossPay).toBe(48245.27);
  });

  it("pays zero for an employee absent all month", () => {
    const result = calculateMonthlySalary({
      ...base,
      daysPresent: 0,
      daysPaidLeave: 0,
      overtimeHours: 0,
    });
    expect(result.earnedBase).toBe(0);
    expect(result.grossPay).toBe(0);
  });
});

describe("calculateDailyWageSalary", () => {
  const base = {
    baseSalary: 1500,
    standardDailyHours: 8,
    overtimeMultiplier: 1.5,
  };

  it("pays exactly days_present * daily rate, no proration cap", () => {
    const result = calculateDailyWageSalary({ ...base, daysPresent: 22, overtimeHours: 0 });
    expect(result.dailyRate).toBe(1500);
    expect(result.earnedBase).toBe(33000);
    expect(result.grossPay).toBe(33000);
  });

  it("adds overtime at (base_salary / standard_daily_hours) * multiplier", () => {
    const result = calculateDailyWageSalary({ ...base, daysPresent: 22, overtimeHours: 5 });
    expect(result.hourlyRate).toBe(187.5);
    expect(result.overtimeAmount).toBe(1406.25);
    expect(result.grossPay).toBe(34406.25);
  });

  it("is not capped by any standard-days ceiling (unlike monthly)", () => {
    const result = calculateDailyWageSalary({ ...base, daysPresent: 31, overtimeHours: 0 });
    expect(result.earnedBase).toBe(46500);
  });

  it("pays zero for zero days present", () => {
    const result = calculateDailyWageSalary({ ...base, daysPresent: 0, overtimeHours: 0 });
    expect(result.grossPay).toBe(0);
  });
});
