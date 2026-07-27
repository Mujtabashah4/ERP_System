"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { ArrowUpDown } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { maskCnic, formatPkr } from "@/lib/format";
import type { Database } from "@/lib/supabase/database.types";

type Employee = Database["public"]["Tables"]["employees"]["Row"];

const STATUS_VARIANT: Record<Employee["employment_status"], "default" | "secondary" | "destructive"> = {
  active: "default",
  on_leave: "secondary",
  terminated: "destructive",
  resigned: "destructive",
};

const STATUS_LABEL_KEY: Record<Employee["employment_status"], "active" | "onLeave" | "terminated" | "resigned"> = {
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

export function EmployeesTable({
  employees,
  canSeeSalary,
  photoUrls,
}: {
  employees: Employee[];
  canSeeSalary: boolean;
  /** employee id -> signed URL; employees.photo_url is a private Storage path. */
  photoUrls: Record<string, string>;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const t = useTranslations("Employees");

  const columns = useMemo<ColumnDef<Employee>[]>(() => {
    const base: ColumnDef<Employee>[] = [
      {
        id: "employee",
        header: ({ column }) => (
          <Button
            variant="ghost"
            size="sm"
            className="-ml-3"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            {t("columns.employee")}
            <ArrowUpDown className="size-3.5" />
          </Button>
        ),
        accessorFn: (row) => row.full_name,
        sortingFn: "text",
        cell: ({ row }) => (
          <Link href={`/employees/${row.original.id}`} className="flex items-center gap-3">
            <Avatar className="size-8">
              {photoUrls[row.original.id] ? <AvatarImage src={photoUrls[row.original.id]} alt="" /> : null}
              <AvatarFallback className="text-xs">{initials(row.original.full_name)}</AvatarFallback>
            </Avatar>
            <div className="flex flex-col">
              <span className="font-medium">{row.original.full_name}</span>
              <span className="text-xs text-muted-foreground">{row.original.emp_code}</span>
            </div>
          </Link>
        ),
      },
      {
        accessorKey: "designation",
        header: t("columns.designation"),
      },
      {
        accessorKey: "department",
        header: t("columns.department"),
        cell: ({ getValue }) => (getValue() as string | null) ?? "—",
      },
      {
        accessorKey: "employment_status",
        header: t("columns.status"),
        cell: ({ getValue }) => {
          const status = getValue() as Employee["employment_status"];
          return <Badge variant={STATUS_VARIANT[status]}>{t(`status.${STATUS_LABEL_KEY[status]}`)}</Badge>;
        },
      },
      {
        id: "cnic",
        header: t("columns.cnic"),
        accessorFn: (row) => row.cnic,
        cell: ({ getValue }) => maskCnic(getValue() as string | null),
      },
    ];

    if (canSeeSalary) {
      base.push({
        accessorKey: "base_salary",
        header: t("columns.baseSalary"),
        cell: ({ getValue }) => formatPkr(getValue() as number),
      });
    }

    return base;
  }, [canSeeSalary, t, photoUrls]);

  const table = useReactTable({
    data: employees,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 25 } },
  });

  return (
    <div className="flex flex-col gap-4">
      <Input
        placeholder={t("searchPlaceholder")}
        value={globalFilter}
        onChange={(e) => setGlobalFilter(e.target.value)}
        className="max-w-sm"
      />
      <div className="rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {t("emptyState")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t("employeeCount", { count: table.getFilteredRowModel().rows.length })}
        </p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            {t("previous")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            {t("next")}
          </Button>
        </div>
      </div>
    </div>
  );
}
