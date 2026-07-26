"use client";

import { useState } from "react";
import { Document, Page, View, Text, Image, StyleSheet, pdf } from "@react-pdf/renderer";
import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { productUrl, qrDataUrl } from "@/lib/qr";
import { Button } from "@/components/ui/button";

const styles = StyleSheet.create({
  page: { padding: 24, flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start" },
  cell: { width: "25%", padding: 8, alignItems: "center" },
  qr: { width: 100, height: 100 },
  sku: { fontSize: 10, fontWeight: 700, marginTop: 4, textAlign: "center" },
  name: { fontSize: 8, color: "#555555", textAlign: "center" },
});

type ProductRef = { id: string; sku: string; name: string };

export function PrintQrSheetButton({ products }: { products: ProductRef[] }) {
  const [pending, setPending] = useState(false);
  const t = useTranslations("Products");

  async function handlePrint() {
    setPending(true);
    try {
      const items = await Promise.all(
        products.map(async (p) => ({ ...p, qr: await qrDataUrl(productUrl(p.id), 200) }))
      );

      const doc = (
        <Document>
          <Page size="A4" style={styles.page}>
            {items.map((item) => (
              <View key={item.id} style={styles.cell}>
                {/* eslint-disable-next-line jsx-a11y/alt-text -- @react-pdf/renderer's Image has no alt prop */}
                <Image src={item.qr} style={styles.qr} />
                <Text style={styles.sku}>{item.sku}</Text>
                <Text style={styles.name}>{item.name}</Text>
              </View>
            ))}
          </Page>
        </Document>
      );

      const blob = await pdf(doc).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qr-sheet-${Date.now()}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" onClick={handlePrint} disabled={pending || products.length === 0}>
      <Printer className="size-4" />
      {pending ? t("generating") : t("printQrSheet", { count: products.length })}
    </Button>
  );
}
