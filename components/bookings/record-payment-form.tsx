"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { recordPayment } from "@/lib/actions/bookings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const METHODS = ["cash", "bank", "jazzcash", "easypaisa", "cheque"] as const;

export function RecordPaymentForm({ bookingId }: { bookingId: string }) {
  const [state, formAction, pending] = useActionState(recordPayment, {});
  const [formKey, setFormKey] = useState(0);

  // React-endorsed "adjust state when a value changes" pattern (setState
  // during render, not in an effect) — resetting the form after a
  // successful save is deriving state from `state`, not a side effect.
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state.success) setFormKey((k) => k + 1);
  }

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.success) toast.success("Payment recorded.");
  }, [state]);

  return (
    <form key={formKey} action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="booking_id" value={bookingId} />
      <Field className="w-32">
        <FieldLabel htmlFor="amount">Amount (PKR)</FieldLabel>
        <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required />
      </Field>
      <Field className="w-36">
        <FieldLabel htmlFor="method">Method</FieldLabel>
        <Select name="method" defaultValue="cash">
          <SelectTrigger id="method" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {METHODS.map((m) => (
              <SelectItem key={m} value={m}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field className="flex-1">
        <FieldLabel htmlFor="pay_note">Note</FieldLabel>
        <Input id="pay_note" name="note" placeholder="e.g. final payment on delivery" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Recording…" : "Record payment"}
      </Button>
    </form>
  );
}
