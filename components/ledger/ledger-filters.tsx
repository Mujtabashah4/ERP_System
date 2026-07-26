"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PAYMENT_METHODS } from "@/components/ledger/ledger-entry-form";
import { hasActiveLedgerFilters } from "@/lib/ledger-filters";

const FILTER_KEYS = ["category", "method", "enteredBy", "minAmount", "maxAmount", "q"] as const;
const DEBOUNCE_MS = 400;

export function LedgerFilters({
  categories,
  enteredByOptions,
}: {
  categories: { id: string; name: string }[];
  enteredByOptions: { id: string; name: string }[];
}) {
  const t = useTranslations("Ledger");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [minAmount, setMinAmount] = useState(searchParams.get("minAmount") ?? "");
  const [maxAmount, setMaxAmount] = useState(searchParams.get("maxAmount") ?? "");

  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`/ledger?${params.toString()}`);
  }

  // Debounce free-text fields so every keystroke doesn't trigger a refetch —
  // selects/buttons commit immediately via setParam instead.
  useEffect(() => {
    const handle = setTimeout(() => {
      if (q !== (searchParams.get("q") ?? "")) setParam("q", q || null);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (minAmount !== (searchParams.get("minAmount") ?? "")) setParam("minAmount", minAmount || null);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minAmount]);

  useEffect(() => {
    const handle = setTimeout(() => {
      if (maxAmount !== (searchParams.get("maxAmount") ?? "")) setParam("maxAmount", maxAmount || null);
    }, DEBOUNCE_MS);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxAmount]);

  const currentParams = Object.fromEntries(searchParams.entries());
  const hasFilters = hasActiveLedgerFilters(currentParams);

  function clearAll() {
    setQ("");
    setMinAmount("");
    setMaxAmount("");
    const params = new URLSearchParams(searchParams.toString());
    for (const key of FILTER_KEYS) params.delete(key);
    router.push(`/ledger?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
      <Select
        value={searchParams.get("category") ?? "all"}
        onValueChange={(v) => setParam("category", v === "all" ? null : v)}
      >
        <SelectTrigger size="sm" className="w-40">
          <SelectValue placeholder={t("filters.categoryPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("filters.allCategories")}</SelectItem>
          {categories.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={searchParams.get("method") ?? "all"}
        onValueChange={(v) => setParam("method", v === "all" ? null : v)}
      >
        <SelectTrigger size="sm" className="w-36">
          <SelectValue placeholder={t("filters.methodPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("filters.allMethods")}</SelectItem>
          {PAYMENT_METHODS.map((m) => (
            <SelectItem key={m.value} value={m.value}>
              {t(`paymentMethods.${m.value}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select
        value={searchParams.get("enteredBy") ?? "all"}
        onValueChange={(v) => setParam("enteredBy", v === "all" ? null : v)}
      >
        <SelectTrigger size="sm" className="w-40">
          <SelectValue placeholder={t("filters.enteredByPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("filters.anyone")}</SelectItem>
          {enteredByOptions.map((u) => (
            <SelectItem key={u.id} value={u.id}>
              {u.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Input
        placeholder={t("filters.minAmountPlaceholder")}
        type="number"
        inputMode="decimal"
        value={minAmount}
        onChange={(e) => setMinAmount(e.target.value)}
        className="h-7 w-28"
      />
      <Input
        placeholder={t("filters.maxAmountPlaceholder")}
        type="number"
        inputMode="decimal"
        value={maxAmount}
        onChange={(e) => setMaxAmount(e.target.value)}
        className="h-7 w-28"
      />
      <Input
        placeholder={t("filters.searchPlaceholder")}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="h-7 w-56"
      />

      {hasFilters ? (
        <Button variant="ghost" size="sm" onClick={clearAll}>
          <X className="size-3.5" />
          {t("filters.clear")}
        </Button>
      ) : null}

      <a href={`/api/ledger/export?${searchParams.toString()}`} className="ml-auto">
        <Button variant="outline" size="sm">
          <Download className="size-3.5" />
          {t("filters.exportCsv")}
        </Button>
      </a>
    </div>
  );
}
