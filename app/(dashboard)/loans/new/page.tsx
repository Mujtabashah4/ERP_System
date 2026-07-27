import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { IssueLoanForm } from "@/components/loans/issue-loan-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewLoanPage() {
  await requirePagePermission("loans.write");
  const t = await getTranslations("Loans");
  const supabase = await createClient();

  const { data: employees } = await supabase
    .from("employees")
    .select("id, full_name, emp_code")
    .eq("employment_status", "active")
    .order("full_name");

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="font-display text-4xl text-primary">{t("issueLoan")}</h1>
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("detailsTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <IssueLoanForm employees={employees ?? []} />
        </CardContent>
      </Card>
    </div>
  );
}
