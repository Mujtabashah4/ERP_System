"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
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
  { value: "cash", label: "Cash" },
  { value: "bank", label: "Bank" },
  { value: "jazzcash", label: "JazzCash" },
  { value: "easypaisa", label: "Easypaisa" },
  { value: "cheque", label: "Cheque" },
  { value: "credit", label: "Credit" },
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
  const [state, formAction, pending] = useActionState(createLedgerEntry, {} as LedgerActionState);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("cash");
  const [date, setDate] = useState(todayKarachi());
  const [showMore, setShowMore] = useState(false);
  const [pendingLargeAmount, setPendingLargeAmount] = useState<FormData | null>(null);
  const [formKey, setFormKey] = useState(0);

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
    }
  }

  // Side effects proper (toast, notifying the parent) stay in an effect —
  // this one never calls setState itself.
  useEffect(() => {
    if (state.error) {
      toast.error(state.error);
    } else if (state.success) {
      toast.success("Saved — add another or close this dialog.");
      onSaved?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function handleFormAction(formData: FormData) {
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
          Expense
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
          Income
        </button>
      </div>

      <Field>
        <FieldLabel htmlFor="amount">Amount (PKR)</FieldLabel>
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
        <span className="text-xs font-medium text-muted-foreground">Category</span>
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
        <span className="text-xs font-medium text-muted-foreground">Payment method</span>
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
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <Field>
        <FieldLabel htmlFor="entry_date">Date</FieldLabel>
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
        {showMore ? "Hide details" : "Add party / description / reference"}
      </button>

      {showMore ? (
        <div className="flex flex-col gap-3">
          <Field>
            <FieldLabel htmlFor="party">Party</FieldLabel>
            <Input id="party" name="party" placeholder="Vendor or customer name" />
          </Field>
          <Field>
            <FieldLabel htmlFor="description">Description</FieldLabel>
            <Input id="description" name="description" />
          </Field>
          <Field>
            <FieldLabel htmlFor="reference_no">Reference no.</FieldLabel>
            <Input id="reference_no" name="reference_no" placeholder="Bill/receipt number" />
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
            <AlertDialogTitle>Confirm large amount</AlertDialogTitle>
            <AlertDialogDescription>
              Rs {Number(pendingLargeAmount?.get("amount") ?? 0).toLocaleString("en-PK")} is unusually
              large — double-check it isn&apos;t a typo (e.g. an extra zero) before saving.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingLargeAmount(null)}>Fix amount</AlertDialogCancel>
            <AlertDialogAction onClick={confirmAndSubmitLargeAmount}>It&apos;s correct</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Button type="submit" disabled={pending || !categoryId} className="h-12 text-base">
        {pending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
