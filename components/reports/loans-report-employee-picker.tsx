"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function LoansReportEmployeePicker({
  employees,
  selectedId,
}: {
  employees: { id: string; emp_code: string; full_name: string }[];
  selectedId?: string;
}) {
  const router = useRouter();

  return (
    <Select value={selectedId} onValueChange={(v) => router.push(`/reports/loans?employee_id=${v}`)}>
      <SelectTrigger className="w-72">
        <SelectValue placeholder="Choose an employee…" />
      </SelectTrigger>
      <SelectContent>
        {employees.map((e) => (
          <SelectItem key={e.id} value={e.id}>
            {e.full_name} ({e.emp_code})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
