import { roundBankers } from "./rounding";

export type ActiveLoan = {
  id: string;
  outstanding: number;
  installmentAmount: number;
  /** Oldest-first ordering key — spec §4.4: "splittable across multiple active loans oldest-first". */
  startPeriod: string;
};

export type LoanRepaymentAllocation = {
  loanId: string;
  amount: number;
  remainingAfter: number;
};

/**
 * Spec §4.4 / §4.5: each active loan contributes min(installment,
 * outstanding) as a repayment, oldest loan first. Unconstrained by the wage
 * floor here on purpose — checkWageFloor below is a separate decision
 * point (warn + require override / reduce installment), not something this
 * function silently resolves by changing amounts.
 */
export function allocateLoanRepayments(loans: ActiveLoan[]): LoanRepaymentAllocation[] {
  const ordered = [...loans].sort((a, b) => a.startPeriod.localeCompare(b.startPeriod));

  return ordered.map((loan) => {
    const amount = roundBankers(Math.min(loan.installmentAmount, loan.outstanding));
    return {
      loanId: loan.id,
      amount,
      remainingAfter: roundBankers(loan.outstanding - amount),
    };
  });
}

export function totalLoanRepayment(allocations: LoanRepaymentAllocation[]): number {
  return roundBankers(allocations.reduce((sum, a) => sum + a.amount, 0));
}

export type WageFloorCheck = {
  breached: boolean;
  shortfall: number;
};

/**
 * Spec §4.4 guard rail: "If loan_repayment would push net_pay below
 * org-configured floor ... warn and require explicit override by
 * super_admin, or reduce installment." This function only detects the
 * breach; the caller decides how to respond (the UI surfaces the choice).
 */
export function checkWageFloor(netPay: number, wageFloor: number): WageFloorCheck {
  const shortfall = roundBankers(wageFloor - netPay);
  return { breached: netPay < wageFloor, shortfall: Math.max(0, shortfall) };
}
