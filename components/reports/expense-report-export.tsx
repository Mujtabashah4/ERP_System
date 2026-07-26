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

type CategoryRow = { category_id: string; category_name: string; category_color: string; total: number };

type Labels = {
  reportTitle: string;
  category: string;
  amount: string;
  total: string;
  footerText: string;
};

function ExpenseDocument({
  orgName,
  periodLabel,
  categories,
  total,
  labels,
}: {
  orgName: string;
  periodLabel: string;
  categories: CategoryRow[];
  total: number;
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: "70%" }}>{labels.category}</Text>
          <Text style={{ width: "30%", textAlign: "right" }}>{labels.amount}</Text>
        </View>
        {categories.map((c) => (
          <View key={c.category_id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: "70%" }}>{c.category_name}</Text>
            <Text style={{ width: "30%", textAlign: "right" }}>{formatPkr(c.total)}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: "70%" }}>{labels.total}</Text>
          <Text style={{ width: "30%", textAlign: "right" }}>{formatPkr(total)}</Text>
        </View>

        <ReportFooter text={labels.footerText} />
      </Page>
    </Document>
  );
}

export function ExpenseReportExport({
  orgName,
  periodLabel,
  categories,
  total,
  generatedBy,
}: {
  orgName: string;
  periodLabel: string;
  categories: CategoryRow[];
  total: number;
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Reports");
  const filenameSafe = periodLabel.replace(/\s+/g, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const labels: Labels = {
        reportTitle: t("expenses.pdf.title"),
        category: t("expenses.pdf.category"),
        amount: t("expenses.pdf.amount"),
        total: t("expenses.pdf.total"),
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <ExpenseDocument
          orgName={orgName}
          periodLabel={periodLabel}
          categories={categories}
          total={total}
          labels={labels}
        />
      ).toBlob();
      downloadBlob(blob, `expenses-${filenameSafe}.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const csv = rowsToCsv(categories.map((c) => ({ category: c.category_name, amount: c.total })));
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `expenses-${filenameSafe}.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv} disabled={categories.length === 0}>
        <Sheet className="size-4" />
        {t("common.csv")}
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || categories.length === 0}>
        <FileDown className="size-4" />
        {pending ? t("common.generating") : t("common.pdf")}
      </Button>
    </div>
  );
}
