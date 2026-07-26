import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { CustomersTable } from "@/components/customers/customers-table";

export default async function CustomersPage() {
  const user = await requireUser();
  const t = await getTranslations("Customers");
  const supabase = await createClient();

  const { data: customers, error } = await supabase.from("customers").select("*").order("name");

  const canWrite = hasPermission(user.role, "customers.write");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        {canWrite ? (
          <Button asChild>
            <Link href="/customers/new">
              <Plus className="size-4" />
              {t("addCustomer")}
            </Link>
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive">{t("loadError", { message: error.message })}</p>
      ) : (
        <CustomersTable customers={customers ?? []} />
      )}
    </div>
  );
}
