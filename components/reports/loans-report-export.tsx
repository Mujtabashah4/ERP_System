"use client";

import { useState } from "react";
import { Document, Page, View, Text, pdf } from "@react-pdf/renderer";
import { FileDown, Sheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPkr } from "@/lib/format";
import { rowsToCsv } from "@/lib/csv";
import { downloadBlob } from "@/lib/download";
import { reportPdfStyles, ReportHeader, ReportFooter, formatGeneratedAt } from "@/components/reports/report-pdf-kit";

type Loan = { id: string; kind: string; principal: number; outstanding: number; status: string; created_at: string };
type Repayment = { id: string; loan_id: string; amount: number; method: string; remaining_after: number; created_at: string };
type Totals = { totalPrincipal: number; totalOutstanding: number; totalRepaid: number };

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-PK", { dateStyle: "medium" });
}

function LoansDocument({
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
  return (
    <Document>
      <Page size="A4" style={reportPdfStyles.page}>
        <ReportHeader orgName={orgName} reportTitle="Loan Statement" periodLabel={employeeName} />

        <Text style={{ fontWeight: 700, marginBottom: 6 }}>Loans</Text>
        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: "20%" }}>Kind</Text>
          <Text style={{ width: "25%" }}>Issued</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>Principal</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>Outstanding</Text>
          <Text style={{ width: "15%" }}>Status</Text>
        </View>
        {loans.map((l) => (
          <View key={l.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: "20%" }}>{l.kind}</Text>
            <Text style={{ width: "25%" }}>{fmtDate(l.created_at)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.principal)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.outstanding)}</Text>
            <Text style={{ width: "15%" }}>{l.status}</Text>
          </View>
        ))}
        <View style={reportPdfStyles.totalRow}>
          <Text style={{ width: "45%" }}>Total</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(totals.totalPrincipal)}</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(totals.totalOutstanding)}</Text>
          <Text style={{ width: "15%" }} />
        </View>

        <Text style={{ fontWeight: 700, marginTop: 20, marginBottom: 6 }}>
          Repayments (total {formatPkr(totals.totalRepaid)})
        </Text>
        <View style={reportPdfStyles.tableHeader}>
          <Text style={{ width: "30%" }}>Date</Text>
          <Text style={{ width: "30%" }}>Method</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>Amount</Text>
          <Text style={{ width: "20%", textAlign: "right" }}>Remaining</Text>
        </View>
        {repayments.map((r) => (
          <View key={r.id} style={reportPdfStyles.tableRow}>
            <Text style={{ width: "30%" }}>{fmtDate(r.created_at)}</Text>
            <Text style={{ width: "30%" }}>{r.method === "salary_deduction" ? "salary deduction" : r.method}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(r.amount)}</Text>
            <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(r.remaining_after)}</Text>
          </View>
        ))}

        <ReportFooter generatedBy={generatedBy} generatedAt={formatGeneratedAt()} />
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
  const filenameSafe = employeeName.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

  async function handlePdf() {
    setPending(true);
    try {
      const blob = await pdf(
        <LoansDocument
          orgName={orgName}
          employeeName={employeeName}
          loans={loans}
          repayments={repayments}
          totals={totals}
          generatedBy={generatedBy}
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
    const csv = `Loans\n${loanRows}\n\nRepayments\n${repaymentRows}`;
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `loan-statement-${filenameSafe}.csv`);
  }

  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" onClick={handleCsv} disabled={loans.length === 0}>
        <Sheet className="size-4" />
        CSV
      </Button>
      <Button type="button" variant="outline" onClick={handlePdf} disabled={pending || loans.length === 0}>
        <FileDown className="size-4" />
        {pending ? "Generating…" : "PDF"}
      </Button>
    </div>
  );
}
