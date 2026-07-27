import Image from "next/image";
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
import { SalaryHistoryTable, type SalaryHistoryRun } from "@/components/payroll/salary-history-table";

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

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Employees");
  const tPayroll = await getTranslations("Payroll");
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

  const photoUrl = employee.photo_url
    ? (await supabase.storage.from("employee-photos").createSignedUrl(employee.photo_url, 3600)).data
        ?.signedUrl
    : null;

  let salaryRuns: SalaryHistoryRun[] = [];
  let salaryAdjustments: { salaryRunId: string; kind: "bonus" | "deduction"; label: string; amount: number }[] = [];
  let salaryLoanRepayments: { salaryRunId: string; label: string; before: number; repaid: number; after: number }[] =
    [];
  let orgSettings: { org_name: string; org_phone: string | null; org_address: string | null } | null = null;

  if (canSeeSalary) {
    const [{ data: runs }, { data: org }] = await Promise.all([
      supabase
        .from("salary_runs")
        .select("*")
        .eq("employee_id", id)
        .order("period_month", { ascending: false }),
      supabase.from("org_settings").select("org_name, org_phone, org_address").eq("id", 1).single(),
    ]);

    orgSettings = org;
    salaryRuns = (runs ?? []).map((r) => ({
      id: r.id,
      periodMonth: r.period_month,
      salaryTypeSnapshot: r.salary_type_snapshot,
      baseSalarySnapshot: r.base_salary_snapshot,
      standardDaysSnapshot: r.standard_days_snapshot,
      daysPresent: r.days_present,
      daysPaidLeave: r.days_paid_leave,
      daysUnpaid: r.days_unpaid,
      overtimeHours: r.overtime_hours,
      earnedBase: r.earned_base,
      overtimeAmount: r.overtime_amount,
      bonusTotal: r.bonus_total,
      deductionTotal: r.deduction_total,
      loanRepayment: r.loan_repayment,
      netPay: r.net_pay,
      status: r.status,
      paidAt: r.paid_at,
      paymentMethod: r.payment_method,
    }));

    const runIds = salaryRuns.map((r) => r.id);
    if (runIds.length > 0) {
      const [{ data: adjustments }, { data: repayments }] = await Promise.all([
        supabase.from("salary_adjustments").select("*").in("salary_run_id", runIds),
        supabase
          .from("loan_repayments")
          .select("salary_run_id, amount, remaining_after, loans(kind, reason)")
          .in("salary_run_id", runIds),
      ]);

      salaryAdjustments = (adjustments ?? []).map((a) => ({
        salaryRunId: a.salary_run_id,
        kind: a.kind as "bonus" | "deduction",
        label: a.label,
        amount: a.amount,
      }));

      // remaining_after is the post-repayment loan balance (set by a DB
      // trigger); the pre-repayment balance is simply that plus what this
      // repayment took off, so no extra query is needed to show before/after.
      // salary_run_id is nullable in the schema generally, but every row
      // here came back from a `.in("salary_run_id", runIds)` filter.
      salaryLoanRepayments = (repayments ?? []).map((r) => ({
        salaryRunId: r.salary_run_id as string,
        label: r.loans?.reason || tPayroll(`salaryHistory.loanKind.${r.loans?.kind ?? "loan"}`),
        before: r.remaining_after + r.amount,
        repaid: r.amount,
        after: r.remaining_after,
      }));
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-lg text-muted-foreground">
            {photoUrl ? (
              <Image src={photoUrl} alt="" fill className="object-cover" unoptimized />
            ) : (
              initials(employee.full_name)
            )}
          </div>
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
          {canSeeSalary ? <TabsTrigger value="salary">{t("tabs.salary")}</TabsTrigger> : null}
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
        {canSeeSalary ? (
          <TabsContent value="salary">
            <SalaryHistoryTable
              runs={salaryRuns}
              adjustments={salaryAdjustments}
              loanRepayments={salaryLoanRepayments}
              employee={{
                fullName: employee.full_name,
                empCode: employee.emp_code,
                designation: employee.designation,
                department: employee.department,
              }}
              org={{
                name: orgSettings?.org_name ?? "RK Engineering",
                phone: orgSettings?.org_phone ?? null,
                address: orgSettings?.org_address ?? null,
              }}
              generatedByName={user.fullName}
            />
          </TabsContent>
        ) : null}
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
