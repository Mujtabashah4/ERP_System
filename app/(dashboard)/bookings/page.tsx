import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { BookingsList } from "@/components/bookings/bookings-list";

export default async function BookingsPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: bookings, error } = await supabase
    .from("bookings")
    .select("id, booking_no, status, booking_date, expected_delivery, total_amount, advance_amount, customers(name)")
    .order("created_at", { ascending: false });

  const canWrite = hasPermission(user.role, "bookings.write");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">Bookings</h1>
          <p className="text-muted-foreground">Every order, from inquiry to delivered.</p>
        </div>
        {canWrite ? (
          <Button asChild>
            <Link href="/bookings/new">
              <Plus className="size-4" />
              New Booking
            </Link>
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive">Couldn&apos;t load bookings: {error.message}</p>
      ) : (
        <BookingsList bookings={bookings ?? []} />
      )}
    </div>
  );
}
