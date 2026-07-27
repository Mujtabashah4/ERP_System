import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { updateCustomer } from "@/lib/actions/customers";
import { CustomerForm } from "@/components/customers/customer-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function EditCustomerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("customers.write");
  const t = await getTranslations("Customers");
  const { id } = await params;

  const supabase = await createClient();
  const { data: customer } = await supabase.from("customers").select("*").eq("id", id).single();

  if (!customer) {
    notFound();
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("editTitle", { name: customer.name })}</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("tabs.details")}</CardTitle>
        </CardHeader>
        <CardContent>
          <CustomerForm action={updateCustomer.bind(null, id)} customer={customer} />
        </CardContent>
      </Card>
    </div>
  );
}
