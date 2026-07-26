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

type Row = {
  id: string;
  employee?: { emp_code: string; full_name: string };
  earned_base: number;
  overtime_amount: number;
  bonus_total: number;
  deduction_total: number;
  loan_repayment: number;
  net_pay: number;
  status: string;
};
type Totals = {
  earned_base: number;
  overtime_amount: number;
  bonus_total: number;
  deduction_total: number;
  loan_repayment: number;
  net_pay: number;
};

type Labels = {
  reportTitle: string;
  employee: string;
  earnedBase: string;
  overtime: string;
  bonus: string;
  deduction: string;
  loanRepay: string;
  netPay: string;
  status: string;
  totalRow: string;
  statusValues: Record<string, string>;
  footerText: string;
};

const COLS = ["22%", "13%", "12%", "11%", "12%", "12%", "13%", "5%"] as const;
const PAYROLL_STATUS_KEYS = ["draft", "finalized", "paid", "voided"] as const;

function PayrollDocument({
  orgName,
  periodLabel,
  rows,
  totals,
  labels,
}: {
  orgName: string;
  periodLabel: string;
  rows: Row[];
  totals: Totals;
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>{labels.employee}</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>{labels.earnedBase}</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>{labels.overtime}</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>{labels.bonus}</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>{labels.deduction}</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>{labels.loanRepay}</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>{labels.netPay}</Text>
          <Text style={{ width: COLS[7] }}>{labels.status}</Text>
        </View>
        {rows.map((r) => (
          <View key={r.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: COLS[0] }}>
              {r.employee?.full_name ?? "—"} ({r.employee?.emp_code})
            </Text>
            <Text style={{ width: COLS[1], textAlign: "right" }}>{formatPkr(r.earned_base)}</Text>
            <Text style={{ width: COLS[2], textAlign: "right" }}>{formatPkr(r.overtime_amount)}</Text>
            <Text style={{ width: COLS[3], textAlign: "right" }}>{formatPkr(r.bonus_total)}</Text>
            <Text style={{ width: COLS[4], textAlign: "right" }}>{formatPkr(r.deduction_total)}</Text>
            <Text style={{ width: COLS[5], textAlign: "right" }}>{formatPkr(r.loan_repayment)}</Text>
            <Text style={{ width: COLS[6], textAlign: "right" }}>{formatPkr(r.net_pay)}</Text>
            <Text style={{ width: COLS[7] }}>{labels.statusValues[r.status] ?? r.status}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: COLS[0] }}>{labels.totalRow}</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>{formatPkr(totals.earned_base)}</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>{formatPkr(totals.overtime_amount)}</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>{formatPkr(totals.bonus_total)}</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>{formatPkr(totals.deduction_total)}</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>{formatPkr(totals.loan_repayment)}</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>{formatPkr(totals.net_pay)}</Text>
          <Text style={{ width: COLS[7] }} />
        </View>

        <ReportFooter text={labels.footerText} />
      </Page>
    </Document>
  );
}

export function PayrollReportExport({
  orgName,
  periodLabel,
  rows,
  totals,
  generatedBy,
}: {
  orgName: string;
  periodLabel: string;
  rows: Row[];
  totals: Totals;
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Reports");
  const filenameSafe = periodLabel.replace(/\s+/g, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const statusValues = Object.fromEntries(PAYROLL_STATUS_KEYS.map((key) => [key, t(`payroll.status.${key}`)]));
      const labels: Labels = {
        reportTitle: t("payroll.pdf.title"),
        employee: t("payroll.pdf.employee"),
        earnedBase: t("payroll.pdf.earnedBase"),
        overtime: t("payroll.pdf.overtime"),
        bonus: t("payroll.pdf.bonus"),
        deduction: t("payroll.pdf.deduction"),
        loanRepay: t("payroll.pdf.loanRepay"),
        netPay: t("payroll.pdf.netPay"),
        status: t("payroll.pdf.status"),
        totalRow: t("payroll.pdf.totalRow", { count: rows.length }),
        statusValues,
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <PayrollDocument orgName={orgName} periodLabel={periodLabel} rows={rows} totals={totals} labels={labels} />
      ).toBlob();
      downloadBlob(blob, `payroll-register-${filenameSafe}.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const csv = rowsToCsv(
      rows.map((r) => ({
        employee: `${r.employee?.full_name ?? ""} (${r.employee?.emp_code ?? ""})`,
        earned_base: r.earned_base,
        overtime_amount: r.overtime_amount,
        bonus_total: r.bonus_total,
        deduction_total: r.deduction_total,
        loan_repayment: r.loan_repayment,
        net_pay: r.net_pay,
        status: r.status,
      }))
    );
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `payroll-register-${filenameSafe}.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv} disabled={rows.length === 0}>
        <Sheet className="size-4" />
        {t("common.csv")}
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || rows.length === 0}>
        <FileDown className="size-4" />
        {pending ? t("common.generating") : t("common.pdf")}
      </Button>
    </div>
  );
}
