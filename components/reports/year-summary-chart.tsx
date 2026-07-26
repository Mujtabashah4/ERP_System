"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors } from "@/components/charts/use-theme-colors";

type Row = { month: string; income: number; expense: number; payrollCost: number };

function shortMonth(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-PK", { month: "short", timeZone: "UTC" });
}

const monthLabelFormatter = (label: unknown) =>
  typeof label === "string"
    ? new Date(`${label}T00:00:00Z`).toLocaleDateString("en-PK", { month: "long", year: "numeric", timeZone: "UTC" })
    : "";
const currencyFormatter = (value: unknown) => formatPkr(Number(value));

export function YearSummaryChart({ rows }: { rows: Row[] }) {
  const colors = useThemeColors();
  const t = useTranslations("Reports");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium">{t("yearSummary.chartTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
            <XAxis dataKey="month" tickFormatter={shortMonth} tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} width={50} />
            <Tooltip labelFormatter={monthLabelFormatter as never} formatter={currencyFormatter as never} />
            <Bar dataKey="income" fill={colors["--income"]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="expense" fill={colors["--expense"]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="payrollCost" fill={colors["--chart-4"]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
