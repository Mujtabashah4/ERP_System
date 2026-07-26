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

type Loan = { id: string; kind: string; principal: number; outstanding: number; status: string; created_at: string };
type Repayment = { id: string; loan_id: string; amount: number; method: string; remaining_after: number; created_at: string };
type Totals = { totalPrincipal: number; totalOutstanding: number; totalRepaid: number };

type Labels = {
  reportTitle: string;
  loansHeading: string;
  kind: string;
  issued: string;
  principal: string;
  outstanding: string;
  status: string;
  total: string;
  repaymentsHeading: string;
  date: string;
  method: string;
  amount: string;
  remaining: string;
  statusValues: Record<string, string>;
  methodSalaryDeduction: string;
  footerText: string;
};

const LOAN_STATUS_KEYS = ["active", "paused", "settled", "written_off"] as const;

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PK", { dateStyle: "medium" });
}

function LoansDocument({
  orgName,
  employeeName,
  loans,
  repayments,
  totals,
  labels,
}: {
  orgName: string;
  employeeName: string;
  loans: Loan[];
  repayments: Repayment[];
  totals: Totals;
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={employeeName} />

        <Text style={{ fontWeight: 700, marginBottom: 6 }}>{labels.loansHeading}</Text>
        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: "20%" }}>{labels.kind}</Text>
          <Text style={{ width: "25%" }}>{labels.issued}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{labels.principal}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{labels.outstanding}</Text>
          <Text style={{ width: "15%" }}>{labels.status}</Text>
        </View>
        {loans.map((l) => (
          <View key={l.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: "20%" }}>{l.kind}</Text>
            <Text style={{ width: "25%" }}>{fmtDate(l.created_at)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.principal)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.outstanding)}</Text>
            <Text style={{ width: "15%" }}>{labels.statusValues[l.status] ?? l.status}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: "45%" }}>{labels.total}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(totals.totalPrincipal)}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(totals.totalOutstanding)}</Text>
          <Text style={{ width: "15%" }} />
        </View>

        <Text style={{ fontWeight: 700, marginTop: 20, marginBottom: 6 }}>{labels.repaymentsHeading}</Text>
        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: "30%" }}>{labels.date}</Text>
          <Text style={{ width: "30%" }}>{labels.method}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{labels.amount}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{labels.remaining}</Text>
        </View>
        {repayments.map((r) => (
          <View key={r.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: "30%" }}>{fmtDate(r.created_at)}</Text>
            <Text style={{ width: "30%" }}>
              {r.method === "salary_deduction" ? labels.methodSalaryDeduction : r.method}
            </Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(r.amount)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(r.remaining_after)}</Text>
          </View>
        ))}

        <ReportFooter text={labels.footerText} />
      </Page>
    </Document>
  );
}

export function LoansReportExport({
  orgName,
  employeeName,
  loans,
  repayments,
  totals,
  generatedBy,
}: {
  orgName: string;
  employeeName: string;
  loans: Loan[];
  repayments: Repayment[];
  totals: Totals;
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Reports");
  const filenameSafe = employeeName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const statusValues = Object.fromEntries(LOAN_STATUS_KEYS.map((key) => [key, t(`loans.status.${key}`)]));
      const labels: Labels = {
        reportTitle: t("loans.pdf.title"),
        loansHeading: t("loans.pdf.loansHeading"),
        kind: t("loans.pdf.kind"),
        issued: t("loans.pdf.issued"),
        principal: t("loans.pdf.principal"),
        outstanding: t("loans.pdf.outstanding"),
        status: t("loans.pdf.status"),
        total: t("loans.pdf.total"),
        repaymentsHeading: t("loans.pdf.repaymentsHeading", { total: formatPkr(totals.totalRepaid) }),
        date: t("loans.pdf.date"),
        method: t("loans.pdf.method"),
        amount: t("loans.pdf.amount"),
        remaining: t("loans.pdf.remaining"),
        statusValues,
        methodSalaryDeduction: t("loans.methodSalaryDeduction"),
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <LoansDocument
          orgName={orgName}
          employeeName={employeeName}
          loans={loans}
          repayments={repayments}
          totals={totals}
          labels={labels}
        />
      ).toBlob();
      downloadBlob(blob, `loan-statement-${filenameSafe}.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const loanRows = rowsToCsv(
      loans.map((l) => ({ kind: l.kind, issued: fmtDate(l.created_at), principal: l.principal, outstanding: l.outstanding, status: l.status }))
    );
    const repaymentRows = rowsToCsv(
      repayments.map((r) => ({ date: fmtDate(r.created_at), method: r.method, amount: r.amount, remaining_after: r.remaining_after }))
    );
    const csv = `${t("loans.pdf.loansHeading")}\n${loanRows}\n\n${t("loans.repaymentsLabel")}\n${repaymentRows}`;
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `loan-statement-${filenameSafe}.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv} disabled={loans.length === 0}>
        <Sheet className="size-4" />
        {t("common.csv")}
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || loans.length === 0}>
        <FileDown className="size-4" />
        {pending ? t("common.generating") : t("common.pdf")}
      </Button>
    </div>
  );
}
