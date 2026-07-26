"use client";

import { useState } from "react";
import { Document, Page, View, Text, pdf } from "@react-pdf/renderer";
import { FileDown, Sheet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatPkr } from "@/lib/format";
import { rowsToCsv } from "@/lib/csv";
import { downloadBlob } from "@/lib/download";
import { reportPdfStyles, ReportHeader, ReportFooter, formatGeneratedAt } from "@/components/reports/report-pdf-kit";

type Row = { month: string; income: number; expense: number; payrollCost: number };
type Totals = { income: number; expense: number; payrollCost: number };

type Labels = {
  reportTitle: string;
  periodLabel: string;
  month: string;
  income: string;
  expense: string;
  net: string;
  payrollCost: string;
  total: string;
  footerText: string;
};

function monthLabel(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-PK", { month: "long", year: "numeric", timeZone: "UTC" });
}

const COLS = ["28%", "18%", "18%", "18%", "18%"] as const;

function YearSummaryDocument({
  orgName,
  rows,
  totals,
  labels,
}: {
  orgName: string;
  rows: Row[];
  totals: Totals;
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={labels.periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>{labels.month}</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>{labels.income}</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>{labels.expense}</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>{labels.net}</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>{labels.payrollCost}</Text>
        </View>
        {rows.map((r) => (
          <View key={r.month} style={reportPdfStyles.tableRow}>
            <Text style={{ width: COLS[0] }}>{monthLabel(r.month)}</Text>
            <Text style={{ width: COLS[1], textAlign: "right" }}>{formatPkr(r.income)}</Text>
            <Text style={{ width: COLS[2], textAlign: "right" }}>{formatPkr(r.expense)}</Text>
            <Text style={{ width: COLS[3], textAlign: "right" }}>{formatPkr(r.income - r.expense)}</Text>
            <Text style={{ width: COLS[4], textAlign: "right" }}>{formatPkr(r.payrollCost)}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: COLS[0] }}>{labels.total}</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>{formatPkr(totals.income)}</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>{formatPkr(totals.expense)}</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>{formatPkr(totals.income - totals.expense)}</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>{formatPkr(totals.payrollCost)}</Text>
        </View>

        <ReportFooter text={labels.footerText} />
      </Page>
    </Document>
  );
}

export function YearSummaryExport({
  orgName,
  rows,
  totals,
  generatedBy,
}: {
  orgName: string;
  rows: Row[];
  totals: Totals;
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Reports");

  async function handlePdf() {
    setPending(true);
    try {
      const labels: Labels = {
        reportTitle: t("yearSummary.pdf.title"),
        periodLabel: t("yearSummary.pdf.periodLabel"),
        month: t("yearSummary.pdf.month"),
        income: t("yearSummary.pdf.income"),
        expense: t("yearSummary.pdf.expense"),
        net: t("yearSummary.pdf.net"),
        payrollCost: t("yearSummary.pdf.payrollCost"),
        total: t("yearSummary.pdf.total"),
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <YearSummaryDocument orgName={orgName} rows={rows} totals={totals} labels={labels} />
      ).toBlob();
      downloadBlob(blob, `year-summary.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const csv = rowsToCsv(
      rows.map((r) => ({
        month: monthLabel(r.month),
        income: r.income,
        expense: r.expense,
        net: r.income - r.expense,
        payroll_cost: r.payrollCost,
      }))
    );
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `year-summary.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv}>
        <Sheet className="size-4" />
        {t("common.csv")}
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending}>
        <FileDown className="size-4" />
        {pending ? t("common.generating") : t("common.pdf")}
      </Button>
    </div>
  );
}
