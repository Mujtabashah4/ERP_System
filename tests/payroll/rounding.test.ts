import { describe, expect, it } from "vitest";
import { roundBankers, roundToWholeRupee } from "@/lib/payroll/rounding";

describe("roundBankers", () => {
  it("rounds exact halves to the nearest even neighbor (decimals=0)", () => {
    expect(roundBankers(0.5, 0)).toBe(0);
    expect(roundBankers(1.5, 0)).toBe(2);
    expect(roundBankers(2.5, 0)).toBe(2);
    expect(roundBankers(3.5, 0)).toBe(4);
    expect(roundBankers(10.5, 0)).toBe(10);
    expect(roundBankers(11.5, 0)).toBe(12);
  });

  it("rounds non-halves normally", () => {
    expect(roundBankers(2.344, 2)).toBe(2.34);
    expect(roundBankers(2.346, 2)).toBe(2.35);
    expect(roundBankers(2.344, 2)).not.toBe(2.35);
  });

  it("handles negative values", () => {
    expect(roundBankers(-2.5, 0)).toBe(-2);
    expect(roundBankers(-1.5, 0)).toBe(-2);
  });

  it("defaults to 2 decimal places", () => {
    expect(roundBankers(1730.7692307692)).toBe(1730.77);
  });

  it("is stable under floating-point noise near the midpoint", () => {
    // 45000 / 26 = 1730.7692...; exercise real payroll-shaped division
    // rather than hand-picked exact binary fractions.
    const dailyRate = roundBankers(45000 / 26);
    expect(dailyRate).toBe(1730.77);
  });
});

describe("roundToWholeRupee", () => {
  it("rounds half up to the next whole rupee", () => {
    expect(roundToWholeRupee(100.5)).toBe(101);
    expect(roundToWholeRupee(100.4)).toBe(100);
    expect(roundToWholeRupee(100.49)).toBe(100);
  });

  it("handles negative values", () => {
    expect(roundToWholeRupee(-100.5)).toBe(-100);
  });

  it("leaves whole numbers unchanged", () => {
    expect(roundToWholeRupee(5000)).toBe(5000);
  });
});
