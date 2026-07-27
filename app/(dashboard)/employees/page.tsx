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

  // employees.photo_url is a private Storage path (0018_employee_photos_
  // storage.sql), not a public URL — batch-sign every employee's photo in
  // one call rather than one createSignedUrl() per row.
  const photoPaths = (employees ?? [])
    .map((e) => e.photo_url)
    .filter((p): p is string => Boolean(p));
  let photoUrls: Record<string, string> = {};
  if (photoPaths.length > 0) {
    const { data: signed } = await supabase.storage.from("employee-photos").createSignedUrls(photoPaths, 3600);
    const pathToUrl = new Map(
      (signed ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])
    );
    photoUrls = Object.fromEntries(
      (employees ?? [])
        .filter((e) => e.photo_url && pathToUrl.has(e.photo_url))
        .map((e) => [e.id, pathToUrl.get(e.photo_url as string) as string])
    );
  }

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
        <EmployeesTable employees={employees ?? []} canSeeSalary={canSeeSalary} photoUrls={photoUrls} />
      )}
    </div>
  );
}
