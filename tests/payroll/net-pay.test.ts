import { describe, expect, it } from "vitest";
import { computeNetPay } from "@/lib/payroll/net-pay";

describe("computeNetPay", () => {
  it("computes gross and net pay with no adjustments", () => {
    const result = computeNetPay({
      earnedBase: 45000.02,
      overtimeAmount: 3245.25,
      bonusTotal: 0,
      deductionTotal: 0,
      loanRepayment: 0,
    });
    expect(result.grossPay).toBe(48245.27);
    expect(result.netPay).toBe(48245); // rounded to whole rupee
    expect(result.blocked).toBe(false);
  });

  it("adds bonuses and subtracts deductions and loan repayment", () => {
    const result = computeNetPay({
      earnedBase: 45000,
      overtimeAmount: 0,
      bonusTotal: 5000,
      deductionTotal: 1000,
      loanRepayment: 2000,
    });
    expect(result.grossPay).toBe(45000);
    expect(result.netPay).toBe(47000);
    expect(result.blocked).toBe(false);
  });

  it("blocks finalize when net pay would go negative", () => {
    const result = computeNetPay({
      earnedBase: 1000,
      overtimeAmount: 0,
      bonusTotal: 0,
      deductionTotal: 500,
      loanRepayment: 2000,
    });
    expect(result.netPay).toBeLessThan(0);
    expect(result.blocked).toBe(true);
  });

  it("does not block when net pay is exactly zero", () => {
    const result = computeNetPay({
      earnedBase: 1000,
      overtimeAmount: 0,
      bonusTotal: 0,
      deductionTotal: 0,
      loanRepayment: 1000,
    });
    expect(result.netPay).toBe(0);
    expect(result.blocked).toBe(false);
  });

  it("rounds the final net pay half up to the whole rupee", () => {
    const result = computeNetPay({
      earnedBase: 100.5,
      overtimeAmount: 0,
      bonusTotal: 0,
      deductionTotal: 0,
      loanRepayment: 0,
    });
    expect(result.netPay).toBe(101);
  });
});
