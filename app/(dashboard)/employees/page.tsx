import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { EmployeesTable } from "@/components/employees/employees-table";

export default async function EmployeesPage() {
  const user = await requireUser();
  const t = await getTranslations("Employees");
  const supabase = await createClient();

  const { data: employees, error } = await supabase
    .from("employees")
    .select("*")
    .order("full_name");

  const canWrite = hasPermission(user.role, "employees.write");
  const canSeeSalary = hasPermission(user.role, "payroll.read");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        {canWrite ? (
          <Button asChild>
            <Link href="/employees/new">
              <Plus className="size-4" />
              {t("addEmployee")}
            </Link>
          </Button>
        ) : null}
      </div>

      {error ? (
        <p className="text-sm text-destructive">{t("loadError", { message: error.message })}</p>
      ) : (
        <EmployeesTable employees={employees ?? []} canSeeSalary={canSeeSalary} />
      )}
    </div>
  );
}
