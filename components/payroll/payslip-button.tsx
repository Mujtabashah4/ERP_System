"use client";

import { useMemo, useState } from "react";
import { Document, Page, View, Text, StyleSheet, pdf } from "@react-pdf/renderer";
import { FileDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatPkr } from "@/lib/format";
import { formatGeneratedAt } from "@/components/reports/report-pdf-kit";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  orgName: { fontSize: 18, fontWeight: 700 },
  orgMeta: { color: "#555555", marginTop: 2 },
  title: { fontSize: 14, fontWeight: 700, textAlign: "right" },
  subtitle: { color: "#555555", textAlign: "right", marginTop: 2 },
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 10, fontWeight: 700, marginBottom: 6, color: "#333333" },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 3 },
  label: { color: "#555555" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridItem: { width: "33%", marginBottom: 6 },
  gridLabel: { color: "#555555", fontSize: 8 },
  tableHeader: { flexDirection: "row", borderBottom: "1px solid #ddd", paddingBottom: 4, marginBottom: 4, fontWeight: 700 },
  tableRow: { flexDirection: "row", paddingVertical: 3, borderBottom: "1px solid #eee" },
  colLabel: { width: "70%" },
  colAmount: { width: "30%", textAlign: "right" },
  totals: { marginTop: 8, alignItems: "flex-end" },
  totalRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginBottom: 3 },
  totalLabel: { color: "#555555" },
  netPayRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginTop: 4, paddingTop: 6, borderTop: "1px solid #333" },
  footer: { marginTop: 32, fontSize: 8, color: "#777777", textAlign: "center" },
});

export type PayslipData = {
  org: { name: string; phone: string | null; address: string | null };
  employee: { fullName: string; empCode: string; designation: string; department: string | null };
  run: {
    periodLabel: string;
    standardDaysSnapshot: number;
    daysPresent: number;
    daysPaidLeave: number;
    daysUnpaid: number;
    overtimeHours: number;
    earnedBase: number;
    overtimeAmount: number;
    bonusTotal: number;
    deductionTotal: number;
    loanRepayment: number;
    netPay: number;
    statusLabel: string;
    paidAt: string | null;
    paymentMethodLabel: string | null;
  };
  adjustments: { kind: "bonus" | "deduction"; label: string; amount: number }[];
  loanRepayments: { label: string; before: number; repaid: number; after: number }[];
  /** The signed-in user downloading this payslip, not the employee it's for. */
  generatedByName: string;
};

// PayslipDocument is rendered by pdf() outside the calling component's JSX
// tree, so it can't call useTranslations itself — labels are resolved in
// PayslipButton (where the hook is valid) and passed down here, same
// pattern as BookingInvoiceButton.
type PayslipLabels = {
  payslipTitle: string;
  empCode: string;
  designation: string;
  attendanceSummary: string;
  standardDays: string;
  daysPresent: string;
  daysPaidLeave: string;
  daysUnpaid: string;
  overtimeHours: string;
  earningsAndDeductions: string;
  earnedBase: string;
  overtimeAmount: string;
  gross: string;
  loanRepayments: string;
  loanBefore: string;
  loanAfter: string;
  netPay: string;
  status: string;
  paidOn: string;
  generatedBy: string;
};

function PayslipDocument({ data, labels }: { data: PayslipData; labels: PayslipLabels }) {
  const gross = data.run.earnedBase + data.run.overtimeAmount;
  const bonuses = data.adjustments.filter((a) => a.kind === "bonus");
  const deductions = data.adjustments.filter((a) => a.kind === "deduction");

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.orgName}>{data.org.name}</Text>
            {data.org.address ? <Text style={styles.orgMeta}>{data.org.address}</Text> : null}
            {data.org.phone ? <Text style={styles.orgMeta}>{data.org.phone}</Text> : null}
          </View>
          <View>
            <Text style={styles.title}>{labels.payslipTitle}</Text>
            <Text style={styles.subtitle}>{data.run.periodLabel}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{data.employee.fullName}</Text>
          <View style={styles.row}>
            <Text style={styles.label}>{labels.empCode}</Text>
            <Text>{data.employee.empCode}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{labels.designation}</Text>
            <Text>
              {data.employee.designation}
              {data.employee.department ? ` · ${data.employee.department}` : ""}
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{labels.attendanceSummary}</Text>
          <View style={styles.grid}>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>{labels.daysPresent}</Text>
              <Text>{data.run.daysPresent}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>{labels.daysPaidLeave}</Text>
              <Text>{data.run.daysPaidLeave}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>{labels.daysUnpaid}</Text>
              <Text>{data.run.daysUnpaid}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>{labels.standardDays}</Text>
              <Text>{data.run.standardDaysSnapshot}</Text>
            </View>
            <View style={styles.gridItem}>
              <Text style={styles.gridLabel}>{labels.overtimeHours}</Text>
              <Text>{data.run.overtimeHours}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{labels.earningsAndDeductions}</Text>
          <View style={styles.tableHeader}>
            <Text style={styles.colLabel}>{" "}</Text>
            <Text style={styles.colAmount}>{" "}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>{labels.earnedBase}</Text>
            <Text style={styles.colAmount}>{formatPkr(data.run.earnedBase)}</Text>
          </View>
          <View style={styles.tableRow}>
            <Text style={styles.colLabel}>{labels.overtimeAmount}</Text>
            <Text style={styles.colAmount}>{formatPkr(data.run.overtimeAmount)}</Text>
          </View>
          {bonuses.map((a, i) => (
            <View key={`bonus-${i}`} style={styles.tableRow}>
              <Text style={styles.colLabel}>{a.label}</Text>
              <Text style={styles.colAmount}>+{formatPkr(a.amount)}</Text>
            </View>
          ))}
          {deductions.map((a, i) => (
            <View key={`deduction-${i}`} style={styles.tableRow}>
              <Text style={styles.colLabel}>{a.label}</Text>
              <Text style={styles.colAmount}>-{formatPkr(a.amount)}</Text>
            </View>
          ))}
          {data.run.loanRepayment > 0 ? (
            <View style={styles.tableRow}>
              <Text style={styles.colLabel}>{labels.loanRepayments}</Text>
              <Text style={styles.colAmount}>-{formatPkr(data.run.loanRepayment)}</Text>
            </View>
          ) : null}
        </View>

        {data.loanRepayments.length > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{labels.loanRepayments}</Text>
            <View style={styles.tableHeader}>
              <Text style={{ width: "40%" }}> </Text>
              <Text style={{ width: "20%", textAlign: "right" }}>{labels.loanBefore}</Text>
              <Text style={{ width: "20%", textAlign: "right" }}>{" "}</Text>
              <Text style={{ width: "20%", textAlign: "right" }}>{labels.loanAfter}</Text>
            </View>
            {data.loanRepayments.map((l, i) => (
              <View key={i} style={styles.tableRow}>
                <Text style={{ width: "40%" }}>{l.label}</Text>
                <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.before)}</Text>
                <Text style={{ width: "20%", textAlign: "right" }}>-{formatPkr(l.repaid)}</Text>
                <Text style={{ width: "20%", textAlign: "right" }}>{formatPkr(l.after)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{labels.gross}</Text>
            <Text>{formatPkr(gross)}</Text>
          </View>
          <View style={styles.netPayRow}>
            <Text style={{ fontWeight: 700 }}>{labels.netPay}</Text>
            <Text style={{ fontWeight: 700 }}>{formatPkr(data.run.netPay)}</Text>
          </View>
        </View>

        <View style={[styles.section, { marginTop: 14 }]}>
          <View style={styles.row}>
            <Text style={styles.label}>{labels.status}</Text>
            <Text>{data.run.statusLabel}</Text>
          </View>
          {data.run.paidAt ? (
            <View style={styles.row}>
              <Text style={styles.label}>{labels.paidOn}</Text>
              <Text>
                {data.run.paidAt}
                {data.run.paymentMethodLabel ? ` · ${data.run.paymentMethodLabel}` : ""}
              </Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.footer}>{labels.generatedBy}</Text>
      </Page>
    </Document>
  );
}

export function PayslipButton({
  data,
  fileNameSuffix,
}: {
  data: PayslipData;
  fileNameSuffix: string;
}) {
  const t = useTranslations("Payroll");
  // pdfKit.generatedBy is shared across every @react-pdf/renderer document in
  // the app (see components/reports/*-export.tsx) — reused here rather than
  // duplicating the "Generated by {name} on {timestamp}" string.
  const tReports = useTranslations("Reports");
  const [pending, setPending] = useState(false);

  const labels: PayslipLabels = useMemo(
    () => ({
      payslipTitle: t("payslip.title"),
      empCode: t("payslip.empCode"),
      designation: t("payslip.designation"),
      attendanceSummary: t("payslip.attendanceSummary"),
      standardDays: t("payslip.standardDays"),
      daysPresent: t("payslip.daysPresent"),
      daysPaidLeave: t("payslip.daysPaidLeave"),
      daysUnpaid: t("payslip.daysUnpaid"),
      overtimeHours: t("payslip.overtimeHours"),
      earningsAndDeductions: t("payslip.earningsAndDeductions"),
      earnedBase: t("payslip.earnedBase"),
      overtimeAmount: t("payslip.overtimeAmount"),
      gross: t("payslip.gross"),
      loanRepayments: t("payslip.loanRepayments"),
      loanBefore: t("payslip.loanBefore"),
      loanAfter: t("payslip.loanAfter"),
      netPay: t("payslip.netPay"),
      status: t("payslip.status"),
      paidOn: t("payslip.paidOn"),
      generatedBy: tReports("pdfKit.generatedBy", {
        generatedBy: data.generatedByName,
        generatedAt: formatGeneratedAt(),
      }),
    }),
    [t, tReports, data.generatedByName]
  );

  async function handleDownload() {
    setPending(true);
    try {
      const blob = await pdf(<PayslipDocument data={data} labels={labels} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payslip-${fileNameSuffix}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleDownload} disabled={pending}>
      <FileDown className="size-4" />
      {pending ? t("payslip.generating") : t("payslip.download")}
    </Button>
  );
}
