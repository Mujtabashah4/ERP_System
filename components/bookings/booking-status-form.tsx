"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { changeBookingStatus } from "@/lib/actions/bookings";
import { BOOKING_STATUSES } from "@/lib/validators/booking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function BookingStatusForm({ bookingId, currentStatus }: { bookingId: string; currentStatus: string }) {
  const [state, formAction, pending] = useActionState(changeBookingStatus, {});
  const [newStatus, setNewStatus] = useState(currentStatus);

  // Revalidation after a successful update re-renders this with a new
  // `currentStatus` prop, but useState's initial value only applies on
  // first mount — resync here (render-time, not an effect) so the select
  // doesn't keep showing the pre-update status.
  const [prevCurrentStatus, setPrevCurrentStatus] = useState(currentStatus);
  if (currentStatus !== prevCurrentStatus) {
    setPrevCurrentStatus(currentStatus);
    setNewStatus(currentStatus);
  }

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.success) toast.success("Status updated.");
  }, [state]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="booking_id" value={bookingId} />
      <Field className="w-44">
        <FieldLabel htmlFor="new_status">Status</FieldLabel>
        <Select name="new_status" value={newStatus} onValueChange={setNewStatus}>
          <SelectTrigger id="new_status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BOOKING_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {s.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field className="flex-1">
        <FieldLabel htmlFor="note">Note (optional)</FieldLabel>
        <Input id="note" name="note" placeholder="e.g. picked up by customer" />
      </Field>
      <Button type="submit" disabled={pending || newStatus === currentStatus}>
        {pending ? "Updating…" : "Update status"}
      </Button>
    </form>
  );
}
