export type LedgerFilters = {
  categoryId?: string;
  method?: string;
  enteredBy?: string;
  minAmount?: number;
  maxAmount?: number;
  q?: string;
};

const FILTER_KEYS = ["category", "method", "enteredBy", "minAmount", "maxAmount", "q"] as const;

export function parseLedgerFilters(params: Record<string, string | undefined>): LedgerFilters {
  const minAmount = Number(params.minAmount);
  const maxAmount = Number(params.maxAmount);
  const q = params.q?.trim();

  return {
    categoryId: params.category || undefined,
    method: params.method || undefined,
    enteredBy: params.enteredBy || undefined,
    minAmount: params.minAmount && Number.isFinite(minAmount) ? minAmount : undefined,
    maxAmount: params.maxAmount && Number.isFinite(maxAmount) ? maxAmount : undefined,
    q: q || undefined,
  };
}

export function hasActiveLedgerFilters(params: Record<string, string | undefined>): boolean {
  return FILTER_KEYS.some((key) => Boolean(params[key]));
}
