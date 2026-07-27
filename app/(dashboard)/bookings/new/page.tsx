import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "@/components/bookings/booking-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewBookingPage() {
  await requirePagePermission("bookings.write");
  const t = await getTranslations("Bookings");
  const supabase = await createClient();

  const [{ data: customers }, { data: products }] = await Promise.all([
    supabase.from("customers").select("id, name, phone").order("name"),
    supabase
      .from("products")
      .select("id, sku, name, price")
      .eq("status", "active")
      .order("name"),
  ]);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("newBooking")}</h1>
        <p className="text-muted-foreground">{t("newBookingSubtitle")}</p>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("detailsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <BookingForm customers={customers ?? []} products={products ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
