"use client";

import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function LoanProgress({
  principal,
  outstanding,
  className,
}: {
  principal: number;
  outstanding: number;
  className?: string;
}) {
  const t = useTranslations("Loans");
  const repaidPct = principal > 0 ? Math.min(100, Math.max(0, ((principal - outstanding) / principal) * 100)) : 0;

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${repaidPct}%` }} />
      </div>
      <span className="text-xs text-muted-foreground">
        {t("repaidPercent", { percent: repaidPct.toFixed(0) })}
      </span>
    </div>
  );
}
