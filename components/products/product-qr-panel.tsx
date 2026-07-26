"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { productUrl, qrDataUrl, stickerSvg, stickerPngBlob } from "@/lib/qr";
import { downloadBlob } from "@/lib/download";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function ProductQrPanel({ productId, sku, name }: { productId: string; sku: string; name: string }) {
  const t = useTranslations("Products");
  const [preview, setPreview] = useState<string | null>(null);
  const url = productUrl(productId);

  useEffect(() => {
    let cancelled = false;
    qrDataUrl(url, 220).then((dataUrl) => {
      if (!cancelled) setPreview(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  async function handleDownloadSvg() {
    const svg = await stickerSvg(url, sku, name);
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `${sku}-qr.svg`);
  }

  async function handleDownloadPng() {
    const blob = await stickerPngBlob(url, sku, name);
    downloadBlob(blob, `${sku}-qr.png`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("qrPanel.title")}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <div className="flex size-40 shrink-0 items-center justify-center rounded-md border border-border bg-white p-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt={t("qrPanel.altText", { sku })} className="size-full" />
          ) : (
            <div className="size-full animate-pulse rounded bg-muted" />
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="break-all text-xs text-muted-foreground">{url}</p>
          <p className="text-sm text-muted-foreground">{t("qrPanel.description")}</p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadSvg}>
              <Download className="size-3.5" />
              {t("qrPanel.downloadSvg")}
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadPng}>
              <Download className="size-3.5" />
              {t("qrPanel.downloadPng")}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
