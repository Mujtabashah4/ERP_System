"use client";

import { useEffect, useState } from "react";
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
import { formatPkr } from "@/lib/format";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Recharts renders `fill`/`stroke` as plain SVG presentation attributes, not
// CSS properties — `var(--token)` only resolves inside an actual style
// context, so passing it straight to `fill`/`stroke` silently renders
// nothing. Resolve the design tokens to their computed values once on
// mount instead. Fallbacks match :root's light-theme values so there's no
// flash of missing color before the effect runs; they self-correct for
// dark mode once resolved.
const THEME_TOKENS = [
  "--income",
  "--expense",
  "--chart-1",
  "--chart-2",
  "--chart-3",
  "--chart-4",
  "--chart-5",
  "--muted-foreground",
] as const;

const FALLBACK_COLORS: Record<(typeof THEME_TOKENS)[number], string> = {
  "--income": "oklch(42.4% 0.087 156.6)",
  "--expense": "oklch(57.0% 0.137 42.1)",
  "--chart-1": "oklch(48% 0.09 156.6)",
  "--chart-2": "oklch(68% 0.15 73.1)",
  "--chart-3": "oklch(57% 0.137 42.1)",
  "--chart-4": "oklch(55% 0.09 220)",
  "--chart-5": "oklch(40% 0.06 50)",
  "--muted-foreground": "oklch(50.6% 0.019 79.3)",
};

function useThemeColors() {
  const [colors, setColors] = useState(FALLBACK_COLORS);

  useEffect(() => {
    const styles = getComputedStyle(document.documentElement);
    const resolved = { ...FALLBACK_COLORS };
    for (const token of THEME_TOKENS) {
      const value = styles.getPropertyValue(token).trim();
      if (value) resolved[token] = value;
    }
    // Reading getComputedStyle is a genuine external-system read (the
    // rendered DOM/CSSOM), not state derived from props — the textbook
    // correct use of an effect, unlike deriving state from other state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setColors(resolved);
  }, []);

  return colors;
}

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

function paymentColor(
  method: string,
  colors: Record<(typeof THEME_TOKENS)[number], string>
): string {
  const byMethod: Record<string, (typeof THEME_TOKENS)[number]> = {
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
  const colors = useThemeColors();
  const topCategories = data.categoryBreakdown.slice(0, 5);
  const categoryTotal = data.categoryBreakdown.reduce((sum, c) => sum + c.total, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">Category breakdown — this month</CardTitle>
        </CardHeader>
        <CardContent>
          {data.categoryBreakdown.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No entries this month yet.</p>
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
          <CardTitle className="text-sm font-medium">Cash vs bank split — this month</CardTitle>
        </CardHeader>
        <CardContent>
          {data.paymentSplit.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No entries this month yet.</p>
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
          <CardTitle className="text-sm font-medium">Daily trend — this month</CardTitle>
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
              <Line type="monotone" dataKey="income" stroke={colors["--income"]} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="expense" stroke={colors["--expense"]} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Month over month — last 12 months</CardTitle>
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
              <Bar dataKey="income" fill={colors["--income"]} radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" fill={colors["--expense"]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
