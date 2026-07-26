"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useThemeColors, type ThemeToken } from "@/components/charts/use-theme-colors";

export type LedgerAnalyticsData = {
  monthLabel: string;
  categoryBreakdown: { category_id: string; category_name: string; category_color: string; total: number }[];
  dailyTrend: { day: string; income: number; expense: number }[];
  monthOverMonth: { month: string; income: number; expense: number }[];
  paymentSplit: { payment_method: string; total: number }[];
};

function shortDay(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-PK", { day: "numeric", timeZone: "UTC" });
}

function shortMonth(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-PK", { month: "short", timeZone: "UTC" });
}

function paymentColor(method: string, colors: Record<ThemeToken, string>): string {
  const byMethod: Record<string, ThemeToken> = {
    cash: "--chart-1",
    bank: "--chart-4",
    jazzcash: "--chart-2",
    easypaisa: "--chart-3",
    cheque: "--chart-5",
    credit: "--muted-foreground",
  };
  return colors[byMethod[method] ?? "--chart-5"];
}

// Recharts' Tooltip formatter/labelFormatter generics are stricter than we
// need here (ValueType | undefined, ReactNode labels) — these small
// wrappers accept the loose runtime shape Recharts actually calls them
// with and are cast at the call site rather than fighting the generics.
const currencyFormatter = (value: unknown) => formatPkr(Number(value));
const dayLabelFormatter = (label: unknown) =>
  typeof label === "string"
    ? new Date(`${label}T00:00:00Z`).toLocaleDateString("en-PK", { dateStyle: "medium", timeZone: "UTC" })
    : "";
const monthLabelFormatter = (label: unknown) =>
  typeof label === "string"
    ? new Date(`${label}T00:00:00Z`).toLocaleDateString("en-PK", { month: "long", year: "numeric", timeZone: "UTC" })
    : "";

export function LedgerAnalytics({ data }: { data: LedgerAnalyticsData }) {
  const t = useTranslations("Ledger");
  const colors = useThemeColors();
  const topCategories = data.categoryBreakdown.slice(0, 5);
  const categoryTotal = data.categoryBreakdown.reduce((sum, c) => sum + c.total, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("charts.categoryBreakdown")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("charts.noEntriesThisMonth")}</p>
          ) : (
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="50%" height={220}>
                <PieChart>
                  <Pie
                    data={data.categoryBreakdown}
                    dataKey="total"
                    nameKey="category_name"
                    innerRadius={55}
                    outerRadius={90}
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {data.categoryBreakdown.map((c) => (
                      <Cell key={c.category_id} fill={c.category_color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={currencyFormatter as never} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="flex flex-1 flex-col gap-1.5 text-sm">
                {topCategories.map((c) => (
                  <li key={c.category_id} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: c.category_color }}
                      />
                      {c.category_name}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      {categoryTotal > 0 ? Math.round((c.total / categoryTotal) * 100) : 0}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("charts.paymentSplit")}</CardTitle>
        </CardHeader>
        <CardContent>
          {data.paymentSplit.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("charts.noEntriesThisMonth")}</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={data.paymentSplit}
                  dataKey="total"
                  nameKey="payment_method"
                  innerRadius={55}
                  outerRadius={90}
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {data.paymentSplit.map((p) => (
                    <Cell key={p.payment_method} fill={paymentColor(p.payment_method, colors)} />
                  ))}
                </Pie>
                <Tooltip formatter={currencyFormatter as never} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("charts.dailyTrend")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={data.dailyTrend}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
              <XAxis
                dataKey="day"
                tickFormatter={shortDay}
                tick={{ fontSize: 12 }}
                interval="preserveStartEnd"
              />
              <YAxis tick={{ fontSize: 12 }} width={50} />
              <Tooltip
                labelFormatter={dayLabelFormatter as never}
                formatter={currencyFormatter as never}
              />
              <Line
                type="monotone"
                dataKey="income"
                stroke={colors["--income"]}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="expense"
                stroke={colors["--expense"]}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("charts.monthOverMonth")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data.monthOverMonth}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-border" />
              <XAxis dataKey="month" tickFormatter={shortMonth} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} width={50} />
              <Tooltip
                labelFormatter={monthLabelFormatter as never}
                formatter={currencyFormatter as never}
              />
              <Bar dataKey="income" fill={colors["--income"]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="expense" fill={colors["--expense"]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
