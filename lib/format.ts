// Spec §3.4: CNIC masked in lists as `35202-*****12-3` (first 5 shown, next
// 5 of the middle group hidden, last 2 of the middle group + suffix shown),
// full value only on detail pages the caller has already gated by
// permission.
export function maskCnic(cnic: string | null | undefined): string {
  if (!cnic) return "—";
  const match = cnic.match(/^(\d{5})-(\d{7})-(\d)$/);
  if (!match) return cnic;
  const [, first, middle, last] = match;
  return `${first}-*****${middle.slice(-2)}-${last}`;
}

export function formatPkr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(amount);
}
