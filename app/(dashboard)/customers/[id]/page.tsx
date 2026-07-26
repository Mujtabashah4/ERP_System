import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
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

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const supabase = await createClient();

  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).single();

  if (!customer) {
    notFound();
  }

  const canWrite = hasPermission(user.role, "customers.write");
  const canSeeAudit = hasPermission(user.role, "audit.read");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl text-primary">{customer.name}</h1>
            <Badge variant={TYPE_VARIANT[customer.customer_type] ?? "outline"}>{customer.customer_type}</Badge>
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
              Edit
            </Link>
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="bookings">Bookings</TabsTrigger>
          {canSeeAudit ? <TabsTrigger value="history">History</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="details" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Phone" value={customer.phone} />
              <Field label="CNIC" value={customer.cnic} />
              <Field label="City" value={customer.city} />
              <Field label="District" value={customer.district} />
              <Field label="Address" value={customer.address} />
            </CardContent>
          </Card>

          {customer.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="text-sm whitespace-pre-wrap">{customer.notes}</CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="bookings">
          <EmptyModuleNotice text="Booking history and totals for this customer will show here once the Bookings module is built." />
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
