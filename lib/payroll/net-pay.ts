import { roundBankers, roundToWholeRupee } from "./rounding";

export type NetPayInput = {
  earnedBase: number;
  overtimeAmount: number;
  bonusTotal: number;
  deductionTotal: number;
  loanRepayment: number;
};

export type NetPayResult = {
  grossPay: number;
  netPay: number;
  /** Spec §4.4: "If net_pay < 0 -> block finalize, show error." */
  blocked: boolean;
};

/**
 * Spec §4.4: net_pay = earned_base + overtime_amt + bonus_total -
 * deduction_total - loan_repayment. Intermediate sum stays at banker's-
 * rounded 2dp; the final net_pay is rounded to a whole rupee (configurable,
 * per spec) as the very last step, so rounding error can't compound.
 */
export function computeNetPay(input: NetPayInput): NetPayResult {
  const grossPay = roundBankers(input.earnedBase + input.overtimeAmount);
  const netPayPrecise = roundBankers(
    grossPay + input.bonusTotal - input.deductionTotal - input.loanRepayment
  );
  const netPay = roundToWholeRupee(netPayPrecise);

  return { grossPay, netPay, blocked: netPay < 0 };
}
