import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditHistoryList } from "@/components/audit-history-list";
import { DeactivateEmployeeForm } from "@/components/employees/deactivate-employee-form";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  active: "default",
  on_leave: "secondary",
  terminated: "destructive",
  resigned: "destructive",
};

const STATUS_LABEL_KEY: Record<string, "active" | "onLeave" | "terminated" | "resigned"> = {
  active: "active",
  on_leave: "onLeave",
  terminated: "terminated",
  resigned: "resigned",
};

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Employees");
  const { id } = await params;
  const supabase = await createClient();

  const { data: employee } = await supabase.from("employees").select("*").eq("id", id).single();

  if (!employee) {
    notFound();
  }

  const canWrite = hasPermission(user.role, "employees.write");
  const canDeactivate = hasPermission(user.role, "employees.delete");
  const canSeeSalary = hasPermission(user.role, "payroll.read");
  const canSeeAudit = hasPermission(user.role, "audit.read");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl text-primary">{employee.full_name}</h1>
            <Badge variant={STATUS_VARIANT[employee.employment_status]}>
              {t(`status.${STATUS_LABEL_KEY[employee.employment_status]}`)}
            </Badge>
          </div>
          <p className="text-muted-foreground">
            {employee.emp_code} · {employee.designation}
            {employee.department ? ` · ${employee.department}` : ""}
          </p>
        </div>
        {canWrite ? (
          <Button asChild variant="outline">
            <Link href={`/employees/${id}/edit`}>
              <Pencil className="size-4" />
              {t("edit")}
            </Link>
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">{t("tabs.profile")}</TabsTrigger>
          <TabsTrigger value="attendance">{t("tabs.attendance")}</TabsTrigger>
          <TabsTrigger value="salary">{t("tabs.salary")}</TabsTrigger>
          <TabsTrigger value="loans">{t("tabs.loans")}</TabsTrigger>
          {canSeeAudit ? <TabsTrigger value="history">{t("tabs.history")}</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="profile" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("identity")}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={t("fields.fatherName")} value={employee.father_name} />
              <Field label={t("fields.cnic")} value={employee.cnic} />
              <Field label={t("fields.phone")} value={employee.phone} />
              <Field label={t("fields.emergencyContact")} value={employee.emergency_contact} />
              <Field label={t("fields.address")} value={employee.address} />
              <Field label={t("fields.dateJoined")} value={employee.date_joined} />
              {employee.date_left ? (
                <Field label={t("fields.dateLeft")} value={employee.date_left} />
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("compensation")}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label={t("fields.salaryType")} value={employee.salary_type} />
              <Field
                label={t("fields.baseSalary")}
                value={canSeeSalary ? formatPkr(employee.base_salary) : t("hidden")}
              />
              <Field
                label={t("fields.standardMonthlyDays")}
                value={String(employee.standard_monthly_days)}
              />
              <Field
                label={t("fields.standardDailyHours")}
                value={String(employee.standard_daily_hours)}
              />
              <Field label={t("fields.overtimeMultiplier")} value={`${employee.overtime_multiplier}×`} />
            </CardContent>
          </Card>

          {employee.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("fields.notes")}</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-sm">{employee.notes}</CardContent>
            </Card>
          ) : null}

          {canDeactivate && employee.employment_status === "active" ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("deactivate")}</CardTitle>
              </CardHeader>
              <CardContent>
                <DeactivateEmployeeForm employeeId={employee.id} />
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="attendance">
          <EmptyModuleNotice text={t("attendanceNotice")} />
        </TabsContent>
        <TabsContent value="salary">
          <EmptyModuleNotice text={t("salaryNotice")} />
        </TabsContent>
        <TabsContent value="loans">
          <EmptyModuleNotice text={t("loansNotice")} />
        </TabsContent>
        {canSeeAudit ? (
          <TabsContent value="history">
            <AuditHistoryList tableName="employees" recordId={id} />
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
