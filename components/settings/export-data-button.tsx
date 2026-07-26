"use client";

import { useState } from "react";
import JSZip from "jszip";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { rowsToCsv } from "@/lib/csv";

export function ExportDataButton() {
  const t = useTranslations("Settings");
  const [pending, setPending] = useState(false);

  async function handleExport() {
    setPending(true);
    try {
      const res = await fetch("/api/settings/export");
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? t("export.failedWithStatus", { status: res.status }));
      }
      const tables = (await res.json()) as Record<string, Record<string, unknown>[]>;

      const zip = new JSZip();
      for (const [table, rows] of Object.entries(tables)) {
        zip.file(`${table}.csv`, rowsToCsv(rows));
      }
      const blob = await zip.generateAsync({ type: "blob" });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rk-erp-export-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("export.failedGeneric"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Button type="button" onClick={handleExport} disabled={pending}>
      <Download className="size-4" />
      {pending ? t("export.exportPending") : t("export.exportLabel")}
    </Button>
  );
}
