import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createEmployee, suggestEmployeeCode } from "@/lib/actions/employees";
import { EmployeeForm } from "@/components/employees/employee-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewEmployeePage() {
  await requirePagePermission("employees.write");
  const t = await getTranslations("Employees");
  const suggestedCode = await suggestEmployeeCode();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("addEmployee")}</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("tabs.profile")}</CardTitle>
        </CardHeader>
        <CardContent>
          <EmployeeForm action={createEmployee} suggestedCode={suggestedCode} />
        </CardContent>
      </Card>
    </div>
  );
}
