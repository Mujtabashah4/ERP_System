import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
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

export default async function EmployeeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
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
              {employee.employment_status.replace("_", " ")}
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
              Edit
            </Link>
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="attendance">Attendance</TabsTrigger>
          <TabsTrigger value="salary">Salary history</TabsTrigger>
          <TabsTrigger value="loans">Loans</TabsTrigger>
          {canSeeAudit ? <TabsTrigger value="history">History</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="profile" className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Identity</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Father's name" value={employee.father_name} />
              <Field label="CNIC" value={employee.cnic} />
              <Field label="Phone" value={employee.phone} />
              <Field label="Emergency contact" value={employee.emergency_contact} />
              <Field label="Address" value={employee.address} />
              <Field label="Date joined" value={employee.date_joined} />
              {employee.date_left ? <Field label="Date left" value={employee.date_left} /> : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Compensation</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Salary type" value={employee.salary_type} />
              <Field
                label="Base salary"
                value={canSeeSalary ? formatPkr(employee.base_salary) : "Hidden"}
              />
              <Field label="Standard monthly days" value={String(employee.standard_monthly_days)} />
              <Field label="Standard daily hours" value={String(employee.standard_daily_hours)} />
              <Field label="Overtime multiplier" value={`${employee.overtime_multiplier}×`} />
            </CardContent>
          </Card>

          {employee.notes ? (
            <Card>
              <CardHeader>
                <CardTitle>Notes</CardTitle>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-sm">{employee.notes}</CardContent>
            </Card>
          ) : null}

          {canDeactivate && employee.employment_status === "active" ? (
            <Card>
              <CardHeader>
                <CardTitle>Deactivate</CardTitle>
              </CardHeader>
              <CardContent>
                <DeactivateEmployeeForm employeeId={employee.id} />
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="attendance">
          <EmptyModuleNotice text="Attendance history for this employee will show here once the Attendance module is built." />
        </TabsContent>
        <TabsContent value="salary">
          <EmptyModuleNotice text="Salary run history and payslips will show here once the Payroll module is built." />
        </TabsContent>
        <TabsContent value="loans">
          <EmptyModuleNotice text="Loan and advance history will show here once the Loans module is built." />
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
