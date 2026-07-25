import { describe, expect, it } from "vitest";
import {
  allocateLoanRepayments,
  totalLoanRepayment,
  checkWageFloor,
  type ActiveLoan,
} from "@/lib/payroll/loan-repayment";

describe("allocateLoanRepayments", () => {
  it("takes the full installment when outstanding covers it", () => {
    const loans: ActiveLoan[] = [
      { id: "a", outstanding: 10000, installmentAmount: 2000, startPeriod: "2026-01-01" },
    ];
    const [allocation] = allocateLoanRepayments(loans);
    expect(allocation.amount).toBe(2000);
    expect(allocation.remainingAfter).toBe(8000);
  });

  it("caps the repayment at outstanding when the installment would overpay the loan off", () => {
    const loans: ActiveLoan[] = [
      { id: "a", outstanding: 500, installmentAmount: 2000, startPeriod: "2026-01-01" },
    ];
    const [allocation] = allocateLoanRepayments(loans);
    expect(allocation.amount).toBe(500);
    expect(allocation.remainingAfter).toBe(0);
  });

  it("orders allocations oldest loan first regardless of input order", () => {
    const loans: ActiveLoan[] = [
      { id: "newer", outstanding: 1000, installmentAmount: 500, startPeriod: "2026-06-01" },
      { id: "older", outstanding: 1000, installmentAmount: 500, startPeriod: "2026-01-01" },
    ];
    const allocations = allocateLoanRepayments(loans);
    expect(allocations.map((a) => a.loanId)).toEqual(["older", "newer"]);
  });

  it("returns an empty array for no active loans", () => {
    expect(allocateLoanRepayments([])).toEqual([]);
  });
});

describe("totalLoanRepayment", () => {
  it("sums allocation amounts", () => {
    const loans: ActiveLoan[] = [
      { id: "a", outstanding: 10000, installmentAmount: 2000, startPeriod: "2026-01-01" },
      { id: "b", outstanding: 300, installmentAmount: 1000, startPeriod: "2026-02-01" },
    ];
    const total = totalLoanRepayment(allocateLoanRepayments(loans));
    expect(total).toBe(2300);
  });

  it("is zero for no allocations", () => {
    expect(totalLoanRepayment([])).toBe(0);
  });
});

describe("checkWageFloor", () => {
  it("does not breach when net pay is at or above the floor", () => {
    expect(checkWageFloor(40700, 40700)).toEqual({ breached: false, shortfall: 0 });
    expect(checkWageFloor(50000, 40700)).toEqual({ breached: false, shortfall: 0 });
  });

  it("breaches and reports the shortfall when net pay falls below the floor", () => {
    const result = checkWageFloor(35000, 40700);
    expect(result.breached).toBe(true);
    expect(result.shortfall).toBe(5700);
  });
});
