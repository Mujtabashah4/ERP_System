import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { updateEmployee } from "@/lib/actions/employees";
import { EmployeeForm } from "@/components/employees/employee-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("employees.write");
  const t = await getTranslations("Employees");
  const { id } = await params;

  const supabase = await createClient();
  const { data: employee } = await supabase.from("employees").select("*").eq("id", id).single();

  if (!employee) {
    notFound();
  }

  const currentPhotoUrl = employee.photo_url
    ? (await supabase.storage.from("employee-photos").createSignedUrl(employee.photo_url, 3600)).data
        ?.signedUrl
    : null;

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">
          {t("editTitle", { name: employee.full_name })}
        </h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("tabs.profile")}</CardTitle>
        </CardHeader>
        <CardContent>
          <EmployeeForm
            action={updateEmployee.bind(null, id)}
            employee={employee}
            currentPhotoUrl={currentPhotoUrl}
          />
        </CardContent>
      </Card>
    </div>
  );
}
