"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { changeBookingStatus } from "@/lib/actions/bookings";
import { BOOKING_STATUSES } from "@/lib/validators/booking";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Maps the snake_case DB status values to the camelCase keys used under the
// Bookings.status translation namespace.
const STATUS_KEY: Record<string, string> = {
  inquiry: "inquiry",
  confirmed: "confirmed",
  advance_received: "advanceReceived",
  in_production: "inProduction",
  ready: "ready",
  delivered: "delivered",
  completed: "completed",
  cancelled: "cancelled",
};

export function BookingStatusForm({ bookingId, currentStatus }: { bookingId: string; currentStatus: string }) {
  const t = useTranslations("Bookings");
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
    else if (state.success) toast.success(t("statusUpdatedToast"));
  }, [state, t]);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="booking_id" value={bookingId} />
      <Field className="w-44">
        <FieldLabel htmlFor="new_status">{t("statusLabel")}</FieldLabel>
        <Select name="new_status" value={newStatus} onValueChange={setNewStatus}>
          <SelectTrigger id="new_status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BOOKING_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status.${STATUS_KEY[s] ?? s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field className="flex-1">
        <FieldLabel htmlFor="note">{t("noteOptionalLabel")}</FieldLabel>
        <Input id="note" name="note" placeholder={t("statusNotePlaceholder")} />
      </Field>
      <Button type="submit" disabled={pending || newStatus === currentStatus}>
        {pending ? t("updating") : t("updateStatus")}
      </Button>
    </form>
  );
}
