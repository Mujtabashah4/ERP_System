"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Camera, X } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { cn } from "@/lib/utils";
import { compressImage } from "@/lib/image-compress";
import { createLedgerEntry, type LedgerActionState } from "@/lib/actions/ledger";

type Category = {
  id: string;
  name: string;
  name_ur: string | null;
  kind: string;
  color: string;
  usageRank: number;
};

export const PAYMENT_METHODS = [
  { value: "cash" },
  { value: "bank" },
  { value: "jazzcash" },
  { value: "easypaisa" },
  { value: "cheque" },
  { value: "credit" },
] as const;

function todayKarachi(): string {
  return new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function LedgerEntryForm({
  categories,
  amountTypoThreshold,
  onSaved,
}: {
  categories: Category[];
  amountTypoThreshold: number;
  onSaved?: () => void;
}) {
  const t = useTranslations("Ledger");
  const [state, formAction, pending] = useActionState(createLedgerEntry, {} as LedgerActionState);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(todayKarachi());
  const [showMore, setShowMore] = useState(false);
  const [pendingLargeAmount, setPendingLargeAmount] = useState<FormData | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [compressingReceipt, setCompressingReceipt] = useState(false);

  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => c.kind === kind || c.kind === "both")
        .sort((a, b) => a.usageRank - b.usageRank),
    [categories, kind]
  );

  // React-endorsed "adjust state when a value changes" pattern (setState
  // during render, not in an effect) so resetting the form for the next
  // entry doesn't trigger a cascading-render lint error.
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state.success) {
      setAmount("");
      setCategoryId(null);
      setFormKey((k) => k + 1);
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
      setReceiptFile(null);
      setReceiptPreview(null);
    }
  }

  useEffect(() => {
    return () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    };
  }, [receiptPreview]);

  // Side effects proper (toast, notifying the parent) stay in an effect —
  // this one never calls setState itself.
  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    } else if (state.success) {
      toast.success(t("form.savedToast"));
      onSaved?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  async function handleReceiptSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setCompressingReceipt(true);
    try {
      const blob = await compressImage(file, 1200, 0.82);
      const compressed = new File([blob], "receipt.jpg", { type: "image/jpeg" });
      if (receiptPreview) URL.revokeObjectURL(receiptPreview);
      setReceiptFile(compressed);
      setReceiptPreview(URL.createObjectURL(compressed));
    } finally {
      setCompressingReceipt(false);
    }
  }

  function removeReceipt() {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(null);
    setReceiptPreview(null);
  }

  function handleFormAction(formData: FormData) {
    formData.delete("receipt");
    if (receiptFile) formData.append("receipt", receiptFile);

    const amountValue = Number(formData.get("amount"));
    if (amountValue >= amountTypoThreshold) {
      setPendingLargeAmount(formData);
      return;
    }
    formAction(formData);
  }

  function confirmAndSubmitLargeAmount() {
    if (!pendingLargeAmount) return;
    formAction(pendingLargeAmount);
    setPendingLargeAmount(null);
  }

  return (
    <form key={formKey} action={handleFormAction} className="flex flex-col gap-4">
      <input type="hidden" name="entry_date" value={date} />
      <input type="hidden" name="category_id" value={categoryId ?? ""} />
      <input type="hidden" name="payment_method" value={method} />
      <input type="hidden" name="kind" value={kind} />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            setKind("expense");
            setCategoryId(null);
          }}
          className={cn(
            "rounded-md border py-3 text-sm font-semibold transition-colors",
            kind === "expense"
              ? "border-expense bg-expense/10 text-expense"
              : "border-border text-muted-foreground"
          )}
        >
          {t("form.expense")}
        </button>
        <button
          type="button"
          onClick={() => {
            setKind("income");
            setCategoryId(null);
          }}
          className={cn(
            "rounded-md border py-3 text-sm font-semibold transition-colors",
            kind === "income"
              ? "border-income bg-income/10 text-income"
              : "border-border text-muted-foreground"
          )}
        >
          {t("form.income")}
        </button>
      </div>

      <Field>
        <FieldLabel htmlFor="amount">{t("form.amountLabel")}</FieldLabel>
        <Input
          id="amount"
          name="amount"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          autoFocus
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="h-14 text-2xl font-semibold"
        />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">{t("form.categoryLabel")}</span>
        <div className="flex flex-wrap gap-2">
          {visibleCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryId(cat.id)}
              style={
                categoryId === cat.id
                  ? { backgroundColor: cat.color, borderColor: cat.color }
                  : { borderColor: cat.color }
              }
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                categoryId === cat.id ? "text-white" : "text-foreground"
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted-foreground">{t("form.paymentMethodLabel")}</span>
        <div className="flex flex-wrap gap-2">
          {PAYMENT_METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => setMethod(m.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                method === m.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-foreground hover:bg-muted"
              )}
            >
              {t(`paymentMethods.${m.value}`)}
            </button>
          ))}
        </div>
      </div>

      <Field>
        <FieldLabel htmlFor="entry_date">{t("form.dateLabel")}</FieldLabel>
        <Input
          id="entry_date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-40"
        />
      </Field>

      <button
        type="button"
        onClick={() => setShowMore((s) => !s)}
        className="text-left text-xs font-medium text-primary"
      >
        {showMore ? t("form.hideDetails") : t("form.showMoreDetails")}
      </button>

      {showMore ? (
        <div className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor="party">{t("form.partyLabel")}</FieldLabel>
            <Input id="party" name="party" placeholder={t("form.partyPlaceholder")} />
          </Field>
          <Field>
            <FieldLabel htmlFor="description">{t("form.descriptionLabel")}</FieldLabel>
            <Input id="description" name="description" />
          </Field>
          <Field>
            <FieldLabel htmlFor="reference_no">{t("form.referenceLabel")}</FieldLabel>
            <Input id="reference_no" name="reference_no" placeholder={t("form.referencePlaceholder")} />
          </Field>
          <Field>
            <FieldLabel>{t("form.receiptLabel")}</FieldLabel>
            {receiptPreview ? (
              <div className="flex items-center gap-3">
                <div className="relative size-16 overflow-hidden rounded-md border border-border">
                  <Image src={receiptPreview} alt="" fill className="object-cover" unoptimized />
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={removeReceipt}>
                  <X className="size-3.5" />
                  {t("form.removeReceipt")}
                </Button>
              </div>
            ) : (
              <label>
                <Button type="button" variant="outline" size="sm" disabled={compressingReceipt} asChild>
                  <span>
                    <Camera className="size-3.5" />
                    {compressingReceipt ? t("form.compressingReceipt") : t("form.addReceipt")}
                  </span>
                </Button>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleReceiptSelect}
                  disabled={compressingReceipt}
                />
              </label>
            )}
          </Field>
        </div>
      ) : null}

      <AlertDialog
        open={pendingLargeAmount !== null}
        onOpenChange={(open) => {
          if (!open) setPendingLargeAmount(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("form.confirmLargeAmountTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("form.confirmLargeAmountDescription", {
                amount: `Rs ${Number(pendingLargeAmount?.get("amount") ?? 0).toLocaleString("en-PK")}`,
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingLargeAmount(null)}>
              {t("form.fixAmount")}
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmAndSubmitLargeAmount}>
              {t("form.confirmCorrect")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Button type="submit" disabled={pending || !categoryId} className="h-12 text-base">
        {pending ? t("form.saving") : t("form.save")}
      </Button>
    </form>
  );
}
