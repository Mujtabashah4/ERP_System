import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LoansReportEmployeePicker } from "@/components/reports/loans-report-employee-picker";
import { LoansReportExport } from "@/components/reports/loans-report-export";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  active: "default",
  paused: "secondary",
  settled: "secondary",
  written_off: "destructive",
};

export default async function LoansReportPage({
  searchParams,
}: {
  searchParams: Promise<{ employee_id?: string }>;
}) {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const { employee_id } = await searchParams;

  const supabase = await createClient();
  const { data: loansWithEmployee } = await supabase
    .from("loans")
    .select("employee_id, employees(id, emp_code, full_name)")
    .order("employee_id");

  const employeeMap = new Map<string, { id: string; emp_code: string; full_name: string }>();
  for (const row of loansWithEmployee ?? []) {
    const emp = row.employees as unknown as { id: string; emp_code: string; full_name: string } | null;
    if (emp) employeeMap.set(emp.id, emp);
  }
  const employeesWithLoans = [...employeeMap.values()].sort((a, b) => a.full_name.localeCompare(b.full_name));

  const selectedEmployee = employee_id ? employeeMap.get(employee_id) : undefined;

  let loans: {
    id: string;
    kind: string;
    principal: number;
    outstanding: number;
    status: string;
    created_at: string;
  }[] = [];
  let repayments: { id: string; loan_id: string; amount: number; method: string; remaining_after: number; created_at: string }[] = [];
  let org: { org_name: string } | null = null;

  if (selectedEmployee) {
    const [loansRes, orgRes] = await Promise.all([
      supabase
        .from("loans")
        .select("id, kind, principal, outstanding, status, created_at")
        .eq("employee_id", selectedEmployee.id)
        .order("created_at"),
      supabase.from("org_settings").select("org_name").eq("id", 1).single(),
    ]);
    loans = loansRes.data ?? [];
    org = orgRes.data;

    const loanIds = loans.map((l) => l.id);
    if (loanIds.length > 0) {
      const { data } = await supabase
        .from("loan_repayments")
        .select("id, loan_id, amount, method, remaining_after, created_at")
        .in("loan_id", loanIds)
        .order("created_at");
      repayments = data ?? [];
    }
  }

  const totalPrincipal = loans.reduce((sum, l) => sum + l.principal, 0);
  const totalOutstanding = loans.reduce((sum, l) => sum + l.outstanding, 0);
  const totalRepaid = repayments.reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("loans.title")}</h1>
        <p className="text-muted-foreground">{t("loans.description")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <LoansReportEmployeePicker employees={employeesWithLoans} selectedId={selectedEmployee?.id} />
        {selectedEmployee ? (
          <LoansReportExport
            orgName={org?.org_name ?? "RK Engineering"}
            employeeName={`${selectedEmployee.full_name} (${selectedEmployee.emp_code})`}
            loans={loans}
            repayments={repayments}
            totals={{ totalPrincipal, totalOutstanding, totalRepaid }}
            generatedBy={user.fullName}
          />
        ) : null}
      </div>

      {!selectedEmployee ? (
        <p className="text-sm text-muted-foreground">
          {employeesWithLoans.length === 0 ? t("loans.noEmployeesWithLoans") : t("loans.chooseEmployee")}
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-4">
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">{t("loans.stats.totalPrincipal")}</p>
              <p className="text-xl font-medium">{formatPkr(totalPrincipal)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">{t("loans.stats.totalRepaid")}</p>
              <p className="text-xl font-medium">{formatPkr(totalRepaid)}</p>
            </div>
            <div className="rounded-lg border border-border bg-card p-3">
              <p className="text-xs text-muted-foreground">{t("loans.stats.outstanding")}</p>
              <p className="text-xl font-medium">{formatPkr(totalOutstanding)}</p>
            </div>
          </div>

          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("loans.loansTable.kind")}</TableHead>
                  <TableHead>{t("loans.loansTable.issued")}</TableHead>
                  <TableHead className="text-right">{t("loans.loansTable.principal")}</TableHead>
                  <TableHead className="text-right">{t("loans.loansTable.outstanding")}</TableHead>
                  <TableHead>{t("loans.loansTable.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loans.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="capitalize">{l.kind}</TableCell>
                    <TableCell>{new Date(l.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" })}</TableCell>
                    <TableCell className="text-right">{formatPkr(l.principal)}</TableCell>
                    <TableCell className="text-right">{formatPkr(l.outstanding)}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANT[l.status] ?? "default"}>{t(`loans.status.${l.status}`)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("loans.repaymentsTable.date")}</TableHead>
                  <TableHead>{t("loans.repaymentsTable.method")}</TableHead>
                  <TableHead className="text-right">{t("loans.repaymentsTable.amount")}</TableHead>
                  <TableHead className="text-right">{t("loans.repaymentsTable.remainingAfter")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {repayments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      {t("loans.repaymentsTable.noRepayments")}
                    </TableCell>
                  </TableRow>
                ) : (
                  repayments.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{new Date(r.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" })}</TableCell>
                      <TableCell>{r.method === "salary_deduction" ? t("loans.methodSalaryDeduction") : r.method}</TableCell>
                      <TableCell className="text-right">{formatPkr(r.amount)}</TableCell>
                      <TableCell className="text-right">{formatPkr(r.remaining_after)}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
