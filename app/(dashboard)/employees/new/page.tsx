import { requirePermission } from "@/lib/auth";
import { createEmployee, suggestEmployeeCode } from "@/lib/actions/employees";
import { EmployeeForm } from "@/components/employees/employee-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewEmployeePage() {
  await requirePermission("employees.write");
  const suggestedCode = await suggestEmployeeCode();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">Add Employee</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent>
          <EmployeeForm action={createEmployee} suggestedCode={suggestedCode} />
        </CardContent>
      </Card>
    </div>
  );
}
