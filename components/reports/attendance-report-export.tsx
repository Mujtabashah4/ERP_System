"use client";

import { useState } from "react";
import { Document, Page, View, Text, pdf } from "@react-pdf/renderer";
import { FileDown, Sheet } from "lucide-react";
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

const COLS = ["30%", "10%", "10%", "10%", "10%", "12%", "9%", "9%"] as const;

function rateLabel(rate: number | null): string {
  return rate === null ? "—" : `${rate.toFixed(1)}%`;
}

function AttendanceDocument({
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
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle="Attendance Summary" periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>Employee</Text>
          <Text style={{ width: COLS[1], textAlign: "right" }}>Present</Text>
          <Text style={{ width: COLS[2], textAlign: "right" }}>Absent</Text>
          <Text style={{ width: COLS[3], textAlign: "right" }}>Half day</Text>
          <Text style={{ width: COLS[4], textAlign: "right" }}>Paid leave</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>Unpaid leave</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>OT hrs</Text>
          <Text style={{ width: COLS[7], textAlign: "right" }}>Rate</Text>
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

        <ReportFooter generatedBy={generatedBy} generatedAt={formatGeneratedAt()} />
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
  const filenameSafe = periodLabel.replace(/\s+/g, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const blob = await pdf(
        <AttendanceDocument orgName={orgName} periodLabel={periodLabel} rows={rows} generatedBy={generatedBy} />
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
        CSV
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || rows.length === 0}>
        <FileDown className="size-4" />
        {pending ? "Generating…" : "PDF"}
      </Button>
    </div>
  );
}
