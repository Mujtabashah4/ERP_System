"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BOOKING_STATUSES, SUBSIDY_SCHEMES } from "@/lib/validators/booking";

export function BookingsReportFilters() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations("Reports");

  function setParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.push(`/reports/bookings?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-3">
      <Input
        type="date"
        value={searchParams.get("from") ?? ""}
        onChange={(e) => setParam("from", e.target.value || null)}
        className="w-40"
        aria-label={t("bookings.filters.fromDate")}
      />
      <Input
        type="date"
        value={searchParams.get("to") ?? ""}
        onChange={(e) => setParam("to", e.target.value || null)}
        className="w-40"
        aria-label={t("bookings.filters.toDate")}
      />
      <Select value={searchParams.get("status") ?? "all"} onValueChange={(v) => setParam("status", v === "all" ? null : v)}>
        <SelectTrigger size="sm" className="w-44">
          <SelectValue placeholder={t("bookings.filters.statusPlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("bookings.filters.allStatuses")}</SelectItem>
          {BOOKING_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {t(`bookings.status.${s}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={searchParams.get("scheme") ?? "all"} onValueChange={(v) => setParam("scheme", v === "all" ? null : v)}>
        <SelectTrigger size="sm" className="w-40">
          <SelectValue placeholder={t("bookings.filters.schemePlaceholder")} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{t("bookings.filters.allSchemes")}</SelectItem>
          {SUBSIDY_SCHEMES.map((s) => (
            <SelectItem key={s} value={s}>
              {s}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
