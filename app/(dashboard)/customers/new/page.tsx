import { requirePermission } from "@/lib/auth";
import { createCustomer } from "@/lib/actions/customers";
import { CustomerForm } from "@/components/customers/customer-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewCustomerPage() {
  await requirePermission("customers.write");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">Add Customer</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <CustomerForm action={createCustomer} />
        </CardContent>
      </Card>
    </div>
  );
}
