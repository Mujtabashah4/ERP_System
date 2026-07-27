"use client";

import { useActionState, useMemo, useState } from "react";
import { Paperclip } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import type { LedgerView } from "@/lib/ledger-period";
import { voidLedgerEntry, type LedgerActionState } from "@/lib/actions/ledger";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Field, FieldLabel } from "@/components/ui/field";

export type LedgerEntryRow = {
  id: string;
  entry_date: string;
  kind: string;
  amount: number;
  payment_method: string;
  party: string | null;
  description: string | null;
  is_voided: boolean;
  void_reason: string | null;
  source: string;
  attachment_url: string | null;
  ledger_categories: { name: string; color: string } | null;
  profiles: { full_name: string } | null;
  voided_by_profile: { full_name: string } | null;
};

export function LedgerEntriesList({
  entries,
  view,
  canVoid,
  receiptUrls,
}: {
  entries: LedgerEntryRow[];
  view: LedgerView;
  canVoid: boolean;
  /** entry id -> signed URL; ledger_entries.attachment_url is a private Storage path. */
  receiptUrls: Record<string, string>;
}) {
  const t = useTranslations("Ledger");
  const rowsWithBalance = useMemo(() => {
    if (view !== "day") return entries.map((e) => ({ ...e, runningBalance: null as number | null }));
    let balance = 0;
    return entries.map((e) => {
      if (!e.is_voided) balance += e.kind === "income" ? e.amount : -e.amount;
      return { ...e, runningBalance: balance };
    });
  }, [entries, view]);

  if (entries.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("entries.noEntriesPeriod")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {rowsWithBalance.map((entry) => (
        <div
          key={entry.id}
          className={`flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between ${
            entry.is_voided ? "opacity-60" : ""
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
              style={{ backgroundColor: entry.ledger_categories?.color ?? "#64748b" }}
            >
              {entry.ledger_categories?.name.slice(0, 1) ?? "?"}
            </span>
            <div className={entry.is_voided ? "line-through" : ""}>
              <div className="flex items-center gap-2 font-medium">
                {entry.ledger_categories?.name ?? t("entries.uncategorized")}
                {entry.source !== "manual" ? (
                  <Badge variant="secondary" className="text-[10px]">
                    {t(`sourceLabels.${entry.source}`)}
                  </Badge>
                ) : null}
              </div>
              <div className="text-xs text-muted-foreground">
                {entry.party ? `${entry.party} · ` : ""}
                {entry.description ?? ""} {t(`paymentMethods.${entry.payment_method}`)}
                {entry.profiles ? t("entries.enteredBy", { name: entry.profiles.full_name }) : ""}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:justify-end">
            <div className="text-right">
              <div
                className={`font-semibold ${
                  entry.is_voided ? "line-through" : entry.kind === "income" ? "text-income" : "text-expense"
                }`}
              >
                {entry.kind === "income" ? "+" : "−"}
                {formatPkr(entry.amount)}
              </div>
              {entry.runningBalance !== null ? (
                <div className="text-xs text-muted-foreground">
                  {t("entries.balance", { amount: formatPkr(entry.runningBalance) })}
                </div>
              ) : null}
            </div>

            {entry.attachment_url && receiptUrls[entry.id] ? (
              <Button variant="ghost" size="sm" asChild>
                <a href={receiptUrls[entry.id]} target="_blank" rel="noopener noreferrer">
                  <Paperclip className="size-3.5" />
                  {t("entries.viewReceipt")}
                </a>
              </Button>
            ) : null}

            {entry.is_voided ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="destructive">{t("entries.voided")}</Badge>
                </TooltipTrigger>
                <TooltipContent>
                  {entry.void_reason}
                  {entry.voided_by_profile ? ` — ${entry.voided_by_profile.full_name}` : ""}
                </TooltipContent>
              </Tooltip>
            ) : canVoid ? (
              <VoidEntryDialog entryId={entry.id} />
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function VoidEntryDialog({ entryId }: { entryId: string }) {
  const t = useTranslations("Ledger");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(voidLedgerEntry, {} as LedgerActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="text-destructive">
          {t("entries.void")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("entries.voidDialogTitle")}</DialogTitle>
          <DialogDescription>
            {t("entries.voidDialogDescription")}
          </DialogDescription>
        </DialogHeader>
        <form
          action={async (formData) => {
            await formAction(formData);
            setOpen(false);
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="id" value={entryId} />
          <Field>
            <FieldLabel htmlFor="void_reason">{t("entries.reasonLabel")}</FieldLabel>
            <Input id="void_reason" name="void_reason" required />
          </Field>
          <DialogFooter>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t("entries.voiding") : t("entries.void")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
