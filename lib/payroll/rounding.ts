/**
 * Banker's rounding (round-half-to-even) to a given number of decimals.
 * Spec §4.4: "All intermediate values rounded to 2dp with banker's
 * rounding" — avoids the small systematic upward bias plain round-half-up
 * introduces across thousands of payroll rows.
 */
export function roundBankers(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  const scaled = value * factor;
  const floor = Math.floor(scaled);
  const diff = scaled - floor;

  // Epsilon guard: floating point occasionally lands at e.g. 2.4999999999998
  // for a true 2.5 — treat anything within 1e-9 of the midpoint as exact.
  const EPSILON = 1e-9;

  let rounded: number;
  if (Math.abs(diff - 0.5) < EPSILON) {
    rounded = floor % 2 === 0 ? floor : floor + 1;
  } else {
    rounded = Math.round(scaled);
  }

  return rounded / factor;
}

/**
 * Final net_pay rounding to whole rupees (spec §4.4: "final net_pay rounded
 * to whole rupees (configurable)"). Standard round-half-up: nobody wants
 * their payslip rounded down at the last step by a banker's parity quirk.
 */
export function roundToWholeRupee(value: number): number {
  return Math.round(value);
}
