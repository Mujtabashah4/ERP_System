import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Pencil } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditHistoryList } from "@/components/audit-history-list";

const TYPE_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  farmer: "default",
  dealer: "secondary",
  government: "secondary",
  other: "outline",
};

const BOOKING_STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  inquiry: "outline",
  confirmed: "secondary",
  advance_received: "secondary",
  in_production: "default",
  ready: "default",
  delivered: "default",
  completed: "default",
  cancelled: "destructive",
};

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Customers");
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).single();

  if (!customer) {
    notFound();
  }

  const canWrite = hasPermission(user.role, "customers.write");
  const canSeeAudit = hasPermission(user.role, "audit.read");
  const canSeeBookings = hasPermission(user.role, "bookings.read");

  const { data: bookings } = canSeeBookings
    ? await supabase
        .from("bookings")
        .select("id, booking_no, status, booking_date, total_amount")
        .eq("customer_id", id)
        .order("booking_date", { ascending: false })
    : { data: null };

  const bookingTotal = (bookings ?? []).reduce((sum, b) => sum + b.total_amount, 0);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl text-primary">{customer.name}</h1>
            <Badge variant={TYPE_VARIANT[customer.customer_type] ?? "outline"}>
              {t(`type.${customer.customer_type}`)}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {[customer.phone, [customer.city, customer.district].filter(Boolean).join(", ")]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        {canWrite ? (
          <Button asChild variant="outline">
            <Link href={`/customers/${id}/edit`}>
              <Pencil className="size-4" />
              {t("edit")}
            </Link>
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">{t("tabs.details")}</TabsTrigger>
          <TabsTrigger value="bookings">{t("tabs.bookings")}</TabsTrigger>
          {canSeeAudit ? <TabsTrigger value="history">{t("tabs.history")}</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="details" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("contactTitle")}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label={t("fields.phone")} value={customer.phone} />
              <Field label={t("fields.cnic")} value={customer.cnic} />
              <Field label={t("fields.city")} value={customer.city} />
              <Field label={t("fields.district")} value={customer.district} />
              <Field label={t("fields.address")} value={customer.address} />
            </CardContent>
          </Card>

          {customer.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("notesTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm whitespace-pre-wrap">{customer.notes}</CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="bookings" className="flex flex-col gap-4">
          {!canSeeBookings ? (
            <EmptyModuleNotice text={t("bookingsNoPermission")} />
          ) : (bookings ?? []).length === 0 ? (
            <EmptyModuleNotice text={t("noBookingsYet")} />
          ) : (
            <>
              <Card>
                <CardContent className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">{t("totalBookedAllTime")}</span>
                  <span className="text-lg font-semibold">{formatPkr(bookingTotal)}</span>
                </CardContent>
              </Card>
              <div className="flex flex-col gap-2">
                {(bookings ?? []).map((b) => (
                  <Link
                    key={b.id}
                    href={`/bookings/${b.id}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-card p-3 text-sm hover:border-primary"
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-medium">{b.booking_no}</span>
                      <Badge variant={BOOKING_STATUS_VARIANT[b.status] ?? "outline"}>
                        {t(`bookingStatus.${b.status}`)}
                      </Badge>
                    </span>
                    <span className="flex items-center gap-3 text-muted-foreground">
                      {b.booking_date}
                      <span className="font-medium text-foreground">{formatPkr(b.total_amount)}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </TabsContent>

        {canSeeAudit ? (
          <TabsContent value="history">
            <AuditHistoryList tableName="customers" recordId={id} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="text-sm">{value || "—"}</span>
    </div>
  );
}

function EmptyModuleNotice({ text }: { text: string }) {
  return (
    <Card>
      <CardContent className="py-8 text-center text-sm text-muted-foreground">{text}</CardContent>
    </Card>
  );
}
