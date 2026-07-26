"use client";

import { useMemo, useState } from "react";
import { Document, Page, View, Text, StyleSheet, pdf } from "@react-pdf/renderer";
import { FileDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatPkr } from "@/lib/format";

const styles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, fontFamily: "Helvetica" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  orgName: { fontSize: 18, fontWeight: 700 },
  orgMeta: { color: "#555555", marginTop: 2 },
  title: { fontSize: 14, fontWeight: 700, textAlign: "right" },
  section: { marginBottom: 16 },
  row: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  label: { color: "#555555" },
  tableHeader: { flexDirection: "row", borderBottom: "1px solid #ddd", paddingBottom: 4, marginBottom: 4, fontWeight: 700 },
  tableRow: { flexDirection: "row", paddingVertical: 3, borderBottom: "1px solid #eee" },
  colItem: { width: "46%" },
  colQty: { width: "12%", textAlign: "right" },
  colPrice: { width: "20%", textAlign: "right" },
  colTotal: { width: "22%", textAlign: "right" },
  totals: { marginTop: 12, alignItems: "flex-end" },
  totalRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginBottom: 3 },
  totalLabel: { color: "#555555" },
  balanceRow: { flexDirection: "row", width: 220, justifyContent: "space-between", marginTop: 4, paddingTop: 4, borderTop: "1px solid #333" },
  footer: { marginTop: 32, fontSize: 8, color: "#777777", textAlign: "center" },
});

type InvoiceData = {
  org: { name: string; phone: string | null; address: string | null; footer: string | null };
  booking: {
    booking_no: string;
    booking_date: string;
    customer_name: string;
    subsidy_scheme: string | null;
    subsidy_ref: string | null;
  };
  items: { name: string; sku: string; quantity: number; unit_price: number; line_total: number }[];
  totalAmount: number;
  paidAmount: number;
};

// InvoiceDocument is rendered by pdf() outside the calling component's JSX
// tree, so it can't call useTranslations itself — the labels are resolved
// in BookingInvoiceButton (where the hook is valid) and passed down here.
type InvoiceLabels = {
  invoiceTitle: string;
  customer: string;
  date: string;
  subsidyScheme: string;
  item: string;
  qty: string;
  unitPrice: string;
  total: string;
  paid: string;
  balanceDue: string;
};

function InvoiceDocument({ data, labels }: { data: InvoiceData; labels: InvoiceLabels }) {
  const balance = data.totalAmount - data.paidAmount;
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
            <Text style={styles.title}>{labels.invoiceTitle}</Text>
            <Text style={styles.orgMeta}>{data.booking.booking_no}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <Text style={styles.label}>{labels.customer}</Text>
            <Text>{data.booking.customer_name}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{labels.date}</Text>
            <Text>{data.booking.booking_date}</Text>
          </View>
          {data.booking.subsidy_scheme && data.booking.subsidy_scheme !== "none" ? (
            <View style={styles.row}>
              <Text style={styles.label}>{labels.subsidyScheme}</Text>
              <Text>
                {data.booking.subsidy_scheme}
                {data.booking.subsidy_ref ? ` — ${data.booking.subsidy_ref}` : ""}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colItem}>{labels.item}</Text>
          <Text style={styles.colQty}>{labels.qty}</Text>
          <Text style={styles.colPrice}>{labels.unitPrice}</Text>
          <Text style={styles.colTotal}>{labels.total}</Text>
        </View>
        {data.items.map((item, i) => (
          <View key={i} style={styles.tableRow}>
            <Text style={styles.colItem}>
              {item.name} ({item.sku})
            </Text>
            <Text style={styles.colQty}>{item.quantity}</Text>
            <Text style={styles.colPrice}>{formatPkr(item.unit_price)}</Text>
            <Text style={styles.colTotal}>{formatPkr(item.line_total)}</Text>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{labels.total}</Text>
            <Text>{formatPkr(data.totalAmount)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{labels.paid}</Text>
            <Text>{formatPkr(data.paidAmount)}</Text>
          </View>
          <View style={styles.balanceRow}>
            <Text style={{ fontWeight: 700 }}>{labels.balanceDue}</Text>
            <Text style={{ fontWeight: 700 }}>{formatPkr(balance)}</Text>
          </View>
        </View>

        {data.org.footer ? <Text style={styles.footer}>{data.org.footer}</Text> : null}
      </Page>
    </Document>
  );
}

export function BookingInvoiceButton({ data }: { data: InvoiceData }) {
  const t = useTranslations("Bookings");
  const [pending, setPending] = useState(false);

  const labels: InvoiceLabels = useMemo(
    () => ({
      invoiceTitle: t("invoiceTitle"),
      customer: t("customerLabel"),
      date: t("dateLabel"),
      subsidyScheme: t("subsidySchemeLabel"),
      item: t("itemColumn"),
      qty: t("qtyColumn"),
      unitPrice: t("unitPriceLabel"),
      total: t("total"),
      paid: t("paid"),
      balanceDue: t("balanceDue"),
    }),
    [t]
  );

  async function handleDownload() {
    setPending(true);
    try {
      const blob = await pdf(<InvoiceDocument data={data} labels={labels} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoice-${data.booking.booking_no}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" variant="outline" onClick={handleDownload} disabled={pending}>
      <FileDown className="size-4" />
      {pending ? t("generating") : t("downloadInvoice")}
    </Button>
  );
}
