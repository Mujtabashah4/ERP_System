"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function LoansReportEmployeePicker({
  employees,
  selectedId,
}: {
  employees: { id: string; emp_code: string; full_name: string }[];
  selectedId?: string;
}) {
  const router = useRouter();
  const t = useTranslations("Reports");

  return (
    <Select value={selectedId} onValueChange={(v) => router.push(`/reports/loans?employee_id=${v}`)}>
      <SelectTrigger className="w-72">
        <SelectValue placeholder={t("loans.employeePickerPlaceholder")} />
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
