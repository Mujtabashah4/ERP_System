import { roundBankers } from "./rounding";

export type SalaryCalculationResult = {
  dailyRate: number;
  hourlyRate: number;
  paidDays: number;
  earnedBase: number;
  overtimeAmount: number;
  /** earnedBase + overtimeAmount, before bonuses/deductions/loan repayment. */
  grossPay: number;
};

export type MonthlySalaryInput = {
  baseSalary: number;
  standardMonthlyDays: number;
  standardDailyHours: number;
  overtimeMultiplier: number;
  daysPresent: number;
  daysPaidLeave: number;
  overtimeHours: number;
};

/**
 * Spec §4.4 monthly formula:
 *   daily_rate  = base_salary / standard_monthly_days
 *   hourly_rate = daily_rate / standard_daily_hours
 *   paid_days   = days_present + days_paid_leave (+ paid holidays, already
 *                 folded into days_paid_leave by summarizeAttendance)
 *   earned_base = min(paid_days, standard_monthly_days) * daily_rate
 *   overtime_amt = overtime_hours * hourly_rate * overtime_multiplier
 *
 * The min() cap is deliberate: a 31-day month must never pay out more than
 * one full month's base salary just because it has more calendar days than
 * standard_monthly_days.
 */
export function calculateMonthlySalary(input: MonthlySalaryInput): SalaryCalculationResult {
  const dailyRate = roundBankers(input.baseSalary / input.standardMonthlyDays);
  const hourlyRate = roundBankers(dailyRate / input.standardDailyHours);

  const paidDays = input.daysPresent + input.daysPaidLeave;
  const cappedPaidDays = Math.min(paidDays, input.standardMonthlyDays);
  const earnedBase = roundBankers(cappedPaidDays * dailyRate);

  const overtimeAmount = roundBankers(input.overtimeHours * hourlyRate * input.overtimeMultiplier);

  return {
    dailyRate,
    hourlyRate,
    paidDays: cappedPaidDays,
    earnedBase,
    overtimeAmount,
    grossPay: roundBankers(earnedBase + overtimeAmount),
  };
}

export type DailyWageSalaryInput = {
  /** For daily-wage employees, base_salary IS the daily rate. */
  baseSalary: number;
  standardDailyHours: number;
  overtimeMultiplier: number;
  daysPresent: number;
  overtimeHours: number;
};

/**
 * Spec §4.4 daily-wage formula:
 *   earned_base  = days_present * base_salary
 *   overtime_amt = overtime_hours * (base_salary / standard_daily_hours) * multiplier
 *
 * No paid-leave or standard-days cap here — a daily-wage employee is paid
 * for exactly the days they showed up, nothing more (paid leave isn't part
 * of a daily-wage arrangement per spec; only monthly employees accrue it).
 */
export function calculateDailyWageSalary(input: DailyWageSalaryInput): SalaryCalculationResult {
  const dailyRate = input.baseSalary;
  const hourlyRate = roundBankers(dailyRate / input.standardDailyHours);

  const earnedBase = roundBankers(input.daysPresent * dailyRate);
  const overtimeAmount = roundBankers(input.overtimeHours * hourlyRate * input.overtimeMultiplier);

  return {
    dailyRate,
    hourlyRate,
    paidDays: input.daysPresent,
    earnedBase,
    overtimeAmount,
    grossPay: roundBankers(earnedBase + overtimeAmount),
  };
}
