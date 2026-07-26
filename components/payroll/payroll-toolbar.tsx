"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { generateDrafts, finalizeMonth, type PayrollActionState } from "@/lib/actions/payroll";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

function monthLabel(periodMonth: string): string {
  return new Date(`${periodMonth}T00:00:00Z`).toLocaleDateString("en-PK", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function PayrollToolbar({
  periodMonth,
  prevMonth,
  nextMonth,
  canFinalize,
  hasDrafts,
}: {
  periodMonth: string;
  prevMonth: string;
  nextMonth: string;
  canFinalize: boolean;
  hasDrafts: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("Payroll");
  const [generateState, generateAction, generatePending] = useActionState(
    generateDrafts,
    {} as PayrollActionState
  );
  const [finalizeState, finalizeAction, finalizePending] = useActionState(
    finalizeMonth,
    {} as PayrollActionState
  );

  if (generateState.error) toast.error(generateState.error);
  if (finalizeState.error) toast.error(finalizeState.error);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" onClick={() => router.push(`/payroll?month=${prevMonth}`)}>
          <ChevronLeft className="size-4" />
        </Button>
        <span className="min-w-40 text-center font-medium">{monthLabel(periodMonth)}</span>
        <Button variant="outline" size="icon" onClick={() => router.push(`/payroll?month=${nextMonth}`)}>
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="flex gap-2">
        <form action={generateAction}>
          <input type="hidden" name="period_month" value={periodMonth} />
          <Button type="submit" variant="secondary" disabled={generatePending}>
            {generatePending ? t("toolbar.generatePending") : t("toolbar.generate")}
          </Button>
        </form>

        {canFinalize ? (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={!hasDrafts || finalizePending}>
                {finalizePending ? t("toolbar.finalizePending") : t("toolbar.finalize")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {t("toolbar.finalizeConfirmTitle", { month: monthLabel(periodMonth) })}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {t("toolbar.finalizeConfirmDescription")}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("toolbar.cancel")}</AlertDialogCancel>
                <form action={finalizeAction}>
                  <input type="hidden" name="period_month" value={periodMonth} />
                  <AlertDialogAction type="submit">{t("toolbar.confirmFinalize")}</AlertDialogAction>
                </form>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : null}
      </div>
    </div>
  );
}
