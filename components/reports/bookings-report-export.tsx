"use client";

import { useState } from "react";
import { Document, Page, View, Text, pdf } from "@react-pdf/renderer";
import { FileDown, Sheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPkr } from "@/lib/format";
import { rowsToCsv } from "@/lib/csv";
import { downloadBlob } from "@/lib/download";
import { reportPdfStyles, ReportHeader, ReportFooter, formatGeneratedAt } from "@/components/reports/report-pdf-kit";

type Booking = {
  id: string;
  booking_no: string;
  status: string;
  subsidy_scheme: string | null;
  booking_date: string;
  total_amount: number;
  advance_amount: number;
  customer_name: string;
};

const COLS = ["16%", "26%", "12%", "16%", "12%", "9%", "9%"] as const;

function BookingsDocument({
  orgName,
  periodLabel,
  bookings,
  totalAmount,
  generatedBy,
}: {
  orgName: string;
  periodLabel: string;
  bookings: Booking[];
  totalAmount: number;
  generatedBy: string;
}) {
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle="Bookings Report" periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>Booking #</Text>
          <Text style={{ width: COLS[1] }}>Customer</Text>
          <Text style={{ width: COLS[2] }}>Date</Text>
          <Text style={{ width: COLS[3] }}>Status</Text>
          <Text style={{ width: COLS[4] }}>Scheme</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>Total</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>Advance</Text>
        </View>
        {bookings.map((b) => (
          <View key={b.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: COLS[0] }}>{b.booking_no}</Text>
            <Text style={{ width: COLS[1] }}>{b.customer_name}</Text>
            <Text style={{ width: COLS[2] }}>{b.booking_date}</Text>
            <Text style={{ width: COLS[3] }}>{b.status.replace("_", " ")}</Text>
            <Text style={{ width: COLS[4] }}>{b.subsidy_scheme ?? "none"}</Text>
            <Text style={{ width: COLS[5], textAlign: "right" }}>{formatPkr(b.total_amount)}</Text>
            <Text style={{ width: COLS[6], textAlign: "right" }}>{formatPkr(b.advance_amount)}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: "88%" }}>Total ({bookings.length} bookings)</Text>
          <Text style={{ width: "12%", textAlign: "right" }}>{formatPkr(totalAmount)}</Text>
        </View>

        <ReportFooter generatedBy={generatedBy} generatedAt={formatGeneratedAt()} />
      </Page>
    </Document>
  );
}

export function BookingsReportExport({
  orgName,
  periodLabel,
  bookings,
  totalAmount,
  generatedBy,
}: {
  orgName: string;
  periodLabel: string;
  bookings: Booking[];
  totalAmount: number;
  generatedBy: string;
}) {
  const [pending, setPending] = useState(false);

  async function handlePdf() {
    setPending(true);
    try {
      const blob = await pdf(
        <BookingsDocument
          orgName={orgName}
          periodLabel={periodLabel}
          bookings={bookings}
          totalAmount={totalAmount}
          generatedBy={generatedBy}
        />
      ).toBlob();
      downloadBlob(blob, `bookings-report.pdf`);
    } finally {
      setPending(false);
    }
  }

  function handleCsv() {
    const csv = rowsToCsv(
      bookings.map((b) => ({
        booking_no: b.booking_no,
        customer: b.customer_name,
        date: b.booking_date,
        status: b.status,
        scheme: b.subsidy_scheme ?? "none",
        total_amount: b.total_amount,
        advance_amount: b.advance_amount,
      }))
    );
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `bookings-report.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv} disabled={bookings.length === 0}>
        <Sheet className="size-4" />
        CSV
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || bookings.length === 0}>
        <FileDown className="size-4" />
        {pending ? "Generating…" : "PDF"}
      </Button>
    </div>
  );
}
