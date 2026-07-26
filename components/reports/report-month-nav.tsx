"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPeriodLabel, shiftPeriod } from "@/lib/ledger-period";

export function ReportMonthNav({ baseHref, periodMonth }: { baseHref: string; periodMonth: string }) {
  const router = useRouter();
  const prevMonth = shiftPeriod("month", periodMonth, -1);
  const nextMonth = shiftPeriod("month", periodMonth, 1);

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={() => router.push(`${baseHref}?month=${prevMonth}`)}>
        <ChevronLeft className="size-4" />
      </Button>
      <span className="min-w-40 text-center font-medium">{formatPeriodLabel("month", periodMonth)}</span>
      <Button variant="outline" size="icon" onClick={() => router.push(`${baseHref}?month=${nextMonth}`)}>
        <ChevronRight className="size-4" />
      </Button>
    </div>
  );
}
