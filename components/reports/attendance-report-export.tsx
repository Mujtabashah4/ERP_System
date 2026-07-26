"use client";

import { useState } from "react";
import { Document, Page, View, Text, pdf } from "@react-pdf/renderer";
import { FileDown, Sheet } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { rowsToCsv } from "@/lib/csv";
import { downloadBlob } from "@/lib/download";
import { reportPdfStyles, ReportHeader, ReportFooter, formatGeneratedAt } from "@/components/reports/report-pdf-kit";

type Row = {
  employee_id: string;
  emp_code: string;
  full_name: string;
  present: number;
  absent: number;
  half_day: number;
  paid_leave: number;
  unpaid_leave: number;
  overtime_hours: number;
  attendanceRate: number | null;
};

type Labels = {
  reportTitle: string;
  employee: string;
  present: string;
  absent: string;
  halfDay: string;
  paidLeave: string;
  unpaidLeave: string;
  otHours: string;
  rate: string;
  footerText: string;
};

const COLS = ["30%", "10%", "10%", "10%", "10%", "12%", "9%", "9%"] as const;

function rateLabel(rate: number | null): string {
  return rate === null ? "—" : `${rate.toFixed(1)}%`;
}

function AttendanceDocument({
  orgName,
  periodLabel,
  rows,
  labels,
}: {
  orgName: string;
  periodLabel: string;
  rows: Row[];
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>{labels.employee}</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>{labels.present}</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>{labels.absent}</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>{labels.halfDay}</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>{labels.paidLeave}</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>{labels.unpaidLeave}</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>{labels.otHours}</Text>
          <Text style={{ width: COLS[7], textAlign: "right" }}>{labels.rate}</Text>
        </View>
        {rows.map((r) => (
          <View key={r.employee_id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: COLS[0] }}>
              {r.full_name} ({r.emp_code})
            </Text>
            <Text style={{ width: COLS[1], textAlign: "right" }}>{r.present}</Text>
            <Text style={{ width: COLS[2], textAlign: "right" }}>{r.absent}</Text>
            <Text style={{ width: COLS[3], textAlign: "right" }}>{r.half_day}</Text>
            <Text style={{ width: COLS[4], textAlign: "right" }}>{r.paid_leave}</Text>
            <Text style={{ width: COLS[5], textAlign: "right" }}>{r.unpaid_leave}</Text>
            <Text style={{ width: COLS[6], textAlign: "right" }}>{r.overtime_hours.toFixed(1)}</Text>
            <Text style={{ width: COLS[7], textAlign: "right" }}>{rateLabel(r.attendanceRate)}</Text>
          </View>
        ))}

        <ReportFooter text={labels.footerText} />
      </Page>
    </Document>
  );
}

export function AttendanceReportExport({
  orgName,
  periodLabel,
  rows,
  generatedBy,
}: {
  orgName: string;
  periodLabel: string;
  rows: Row[];
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Reports");
  const filenameSafe = periodLabel.replace(/\s+/g, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const labels: Labels = {
        reportTitle: t("attendance.pdf.title"),
        employee: t("attendance.pdf.employee"),
        present: t("attendance.pdf.present"),
        absent: t("attendance.pdf.absent"),
        halfDay: t("attendance.pdf.halfDay"),
        paidLeave: t("attendance.pdf.paidLeave"),
        unpaidLeave: t("attendance.pdf.unpaidLeave"),
        otHours: t("attendance.pdf.otHours"),
        rate: t("attendance.pdf.rate"),
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <AttendanceDocument orgName={orgName} periodLabel={periodLabel} rows={rows} labels={labels} />
      ).toBlob();
      downloadBlob(blob, `attendance-summary-${filenameSafe}.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const csv = rowsToCsv(
      rows.map((r) => ({
        employee: `${r.full_name} (${r.emp_code})`,
        present: r.present,
        absent: r.absent,
        half_day: r.half_day,
        paid_leave: r.paid_leave,
        unpaid_leave: r.unpaid_leave,
        overtime_hours: r.overtime_hours,
        attendance_rate: r.attendanceRate === null ? "" : r.attendanceRate.toFixed(1),
      }))
    );
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `attendance-summary-${filenameSafe}.csv`);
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
