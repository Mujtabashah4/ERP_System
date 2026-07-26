import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookingStatusForm } from "@/components/bookings/booking-status-form";
import { RecordPaymentForm } from "@/components/bookings/record-payment-form";
import { BookingInvoiceButton } from "@/components/bookings/booking-invoice-button";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  inquiry: "outline",
  confirmed: "secondary",
  advance_received: "secondary",
  in_production: "default",
  ready: "default",
  delivered: "default",
  completed: "default",
  cancelled: "destructive",
};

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

export default async function BookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Bookings");
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: booking }, { data: items }, { data: events }, { data: payments }, { data: orgSettings }] =
    await Promise.all([
      supabase.from("bookings").select("*, customers(id, name, phone)").eq("id", id).single(),
      supabase
        .from("booking_items")
        .select("id, quantity, unit_price, line_total, products(sku, name)")
        .eq("booking_id", id),
      supabase
        .from("booking_events")
        .select("id, from_status, to_status, note, created_at, profiles(full_name)")
        .eq("booking_id", id)
        .order("created_at", { ascending: false }),
      supabase
        .from("ledger_entries")
        .select("id, entry_date, amount, payment_method, description, is_voided")
        .eq("source", "booking")
        .eq("source_id", id)
        .order("entry_date"),
      supabase.from("org_settings").select("org_name, org_phone, org_address, invoice_footer").eq("id", 1).single(),
    ]);

  if (!booking) {
    notFound();
  }

  const canWrite = hasPermission(user.role, "bookings.write");
  const paidAmount = (payments ?? []).filter((p) => !p.is_voided).reduce((sum, p) => sum + p.amount, 0);
  const balance = booking.total_amount - paidAmount;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl text-primary">{booking.booking_no}</h1>
            <Badge variant={STATUS_VARIANT[booking.status] ?? "outline"}>
              {t(`status.${STATUS_KEY[booking.status] ?? booking.status}`)}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            <Link href={`/customers/${booking.customers?.id}`} className="hover:underline">
              {booking.customers?.name}
            </Link>
            {" · "}
            {booking.booking_date}
          </p>
        </div>
        <BookingInvoiceButton
          data={{
            org: {
              name: orgSettings?.org_name ?? "RK Engineering",
              phone: orgSettings?.org_phone ?? null,
              address: orgSettings?.org_address ?? null,
              footer: orgSettings?.invoice_footer ?? null,
            },
            booking: {
              booking_no: booking.booking_no,
              booking_date: booking.booking_date,
              customer_name: booking.customers?.name ?? "",
              subsidy_scheme: booking.subsidy_scheme,
              subsidy_ref: booking.subsidy_ref,
            },
            items: (items ?? []).map((i) => ({
              name: i.products?.name ?? "",
              sku: i.products?.sku ?? "",
              quantity: i.quantity,
              unit_price: i.unit_price,
              line_total: i.line_total,
            })),
            totalAmount: booking.total_amount,
            paidAmount,
          }}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("itemsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {(items ?? []).map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <span>
                  {item.products?.name} <span className="text-muted-foreground">({item.products?.sku})</span> ×{" "}
                  {item.quantity}
                </span>
                <span>{formatPkr(item.line_total)}</span>
              </div>
            ))}
            {booking.subsidy_scheme && booking.subsidy_scheme !== "none" ? (
              <p className="text-xs text-muted-foreground">
                {t("subsidyLabel")} {booking.subsidy_scheme}
                {booking.subsidy_ref ? ` — ${booking.subsidy_ref}` : ""}
              </p>
            ) : null}
            {booking.notes ? <p className="text-sm whitespace-pre-wrap">{booking.notes}</p> : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("amountsTitle")}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("total")}</span>
              <span>{formatPkr(booking.total_amount)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t("paid")}</span>
              <span>{formatPkr(paidAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-2 font-semibold">
              <span>{t("balanceDue")}</span>
              <span className={balance > 0 ? "text-expense" : "text-income"}>{formatPkr(balance)}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("statusLabel")}</CardTitle>
          </CardHeader>
          <CardContent>
            <BookingStatusForm bookingId={id} currentStatus={booking.status} />
          </CardContent>
        </Card>
      ) : null}

      {canWrite ? (
        <Card>
          <CardHeader>
            <CardTitle>{t("recordPayment")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordPaymentForm bookingId={id} />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("paymentsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {(payments ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noPaymentsYet")}</p>
          ) : (
            (payments ?? []).map((p) => (
              <div key={p.id} className="flex items-center justify-between text-sm">
                <span className={p.is_voided ? "text-muted-foreground line-through" : ""}>
                  {p.entry_date} · {p.description} ({p.payment_method})
                </span>
                <span className={p.is_voided ? "text-muted-foreground line-through" : "text-income"}>
                  {formatPkr(p.amount)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("timelineTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {(events ?? []).map((e) => (
            <div key={e.id} className="text-sm">
              <span className="font-medium">
                {e.from_status
                  ? `${t(`status.${STATUS_KEY[e.from_status] ?? e.from_status}`)} → `
                  : `${t("createdLabel")} `}
                {t(`status.${STATUS_KEY[e.to_status] ?? e.to_status}`)}
              </span>
              <span className="text-muted-foreground">
                {" — "}
                {e.profiles?.full_name ?? t("systemLabel")},{" "}
                {new Date(e.created_at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}
              </span>
              {e.note ? <p className="text-muted-foreground">{e.note}</p> : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
