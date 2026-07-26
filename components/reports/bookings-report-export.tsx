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

type Labels = {
  reportTitle: string;
  bookingNo: string;
  customer: string;
  date: string;
  status: string;
  scheme: string;
  total: string;
  advance: string;
  totalRow: string;
  statusValues: Record<string, string>;
  footerText: string;
};

const COLS = ["16%", "26%", "12%", "16%", "12%", "9%", "9%"] as const;
const BOOKING_STATUS_KEYS = [
  "inquiry",
  "confirmed",
  "advance_received",
  "in_production",
  "ready",
  "delivered",
  "completed",
  "cancelled",
] as const;

function BookingsDocument({
  orgName,
  periodLabel,
  bookings,
  totalAmount,
  labels,
}: {
  orgName: string;
  periodLabel: string;
  bookings: Booking[];
  totalAmount: number;
  labels: Labels;
}) {
  return (
    <Document>
      <Page size="A4" orientation="landscape" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle={labels.reportTitle} periodLabel={periodLabel} />

        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: COLS[0] }}>{labels.bookingNo}</Text>
          <Text style={{ width: COLS[1] }}>{labels.customer}</Text>
          <Text style={{ width: COLS[2] }}>{labels.date}</Text>
          <Text style={{ width: COLS[3] }}>{labels.status}</Text>
          <Text style={{ width: COLS[4] }}>{labels.scheme}</Text>
          <Text style={{ width: COLS[5], textAlign: "right" }}>{labels.total}</Text>
          <Text style={{ width: COLS[6], textAlign: "right" }}>{labels.advance}</Text>
        </View>
        {bookings.map((b) => (
          <View key={b.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: COLS[0] }}>{b.booking_no}</Text>
            <Text style={{ width: COLS[1] }}>{b.customer_name}</Text>
            <Text style={{ width: COLS[2] }}>{b.booking_date}</Text>
            <Text style={{ width: COLS[3] }}>{labels.statusValues[b.status] ?? b.status}</Text>
            <Text style={{ width: COLS[4] }}>{b.subsidy_scheme ?? "none"}</Text>
            <Text style={{ width: COLS[5], textAlign: "right" }}>{formatPkr(b.total_amount)}</Text>
            <Text style={{ width: COLS[6], textAlign: "right" }}>{formatPkr(b.advance_amount)}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: "88%" }}>{labels.totalRow}</Text>
          <Text style={{ width: "12%", textAlign: "right" }}>{formatPkr(totalAmount)}</Text>
        </View>

        <ReportFooter text={labels.footerText} />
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
  const t = useTranslations("Reports");

  async function handlePdf() {
    setPending(true);
    try {
      const statusValues = Object.fromEntries(
        BOOKING_STATUS_KEYS.map((key) => [key, t(`bookings.status.${key}`)])
      );
      const labels: Labels = {
        reportTitle: t("bookings.pdf.title"),
        bookingNo: t("bookings.pdf.bookingNo"),
        customer: t("bookings.pdf.customer"),
        date: t("bookings.pdf.date"),
        status: t("bookings.pdf.status"),
        scheme: t("bookings.pdf.scheme"),
        total: t("bookings.pdf.total"),
        advance: t("bookings.pdf.advance"),
        totalRow: t("bookings.pdf.totalRow", { count: bookings.length }),
        statusValues,
        footerText: t("pdfKit.generatedBy", { generatedBy, generatedAt: formatGeneratedAt() }),
      };
      const blob = await pdf(
        <BookingsDocument
          orgName={orgName}
          periodLabel={periodLabel}
          bookings={bookings}
          totalAmount={totalAmount}
          labels={labels}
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
        {t("common.csv")}
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || bookings.length === 0}>
        <FileDown className="size-4" />
        {pending ? t("common.generating") : t("common.pdf")}
      </Button>
    </div>
  );
}
