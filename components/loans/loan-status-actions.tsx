"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateLoanStatus, type RepaymentState } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";

export function LoanStatusActions({ loanId, status }: { loanId: string; status: string }) {
  const t = useTranslations("Loans");
  const [, formAction, pending] = useActionState(updateLoanStatus, {} as RepaymentState);

  if (status !== "active" && status !== "paused") return null;

  return (
    <form action={formAction}>
      <input type="hidden" name="loan_id" value={loanId} />
      <input type="hidden" name="status" value={status === "active" ? "paused" : "active"} />
      <Button type="submit" variant="outline" disabled={pending}>
        {status === "active" ? t("pauseInstallments") : t("resumeInstallments")}
      </Button>
    </form>
  );
}
