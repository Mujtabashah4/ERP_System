"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { findProductBySku } from "@/lib/actions/products";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IDetectedBarcode } from "@yudiel/react-qr-scanner";

function ScannerLoading() {
  const t = useTranslations("Products");
  return (
    <div className="flex aspect-square items-center justify-center text-muted-foreground">
      {t("scanPage.loadingCamera")}
    </div>
  );
}

// Camera access only makes sense client-side; keeping it out of the server
// bundle entirely avoids pulling barcode-detector's WASM ponyfill into SSR.
const Scanner = dynamic(() => import("@yudiel/react-qr-scanner").then((m) => m.Scanner), {
  ssr: false,
  loading: ScannerLoading,
});

function extractProductId(rawValue: string): string | null {
  const match = rawValue.match(/\/p\/([0-9a-f-]{36})/i);
  return match ? match[1] : null;
}

export function QrScannerClient() {
  const router = useRouter();
  const t = useTranslations("Products");
  const [sku, setSku] = useState("");
  const [pending, setPending] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [navigating, setNavigating] = useState(false);

  function handleScan(codes: IDetectedBarcode[]) {
    if (navigating || !codes[0]) return;
    const productId = extractProductId(codes[0].rawValue);
    if (!productId) {
      toast.error(t("scanPage.invalidCode"));
      return;
    }
    setNavigating(true);
    router.push(`/products/${productId}`);
  }

  async function handleManualLookup(e: React.FormEvent) {
    e.preventDefault();
    if (!sku.trim()) return;
    setPending(true);
    const result = await findProductBySku(sku);
    setPending(false);
    if ("error" in result) {
      toast.error(result.error);
      return;
    }
    router.push(`/products/${result.id}`);
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="font-display text-4xl text-primary">{t("scanPage.heading")}</h1>

      <div className="mx-auto w-full max-w-sm overflow-hidden rounded-xl bg-black">
        {cameraError ? (
          <div className="flex aspect-square items-center justify-center p-4 text-center text-sm text-white">
            {cameraError}
          </div>
        ) : (
          <Scanner
            onScan={handleScan}
            onError={(err) => setCameraError(err.message)}
            formats={["qr_code"]}
            styles={{ container: { width: "100%" } }}
          />
        )}
      </div>

      <form onSubmit={handleManualLookup} className="mx-auto flex w-full max-w-sm gap-2">
        <Input
          placeholder={t("scanPage.skuPlaceholder")}
          value={sku}
          onChange={(e) => setSku(e.target.value)}
        />
        <Button type="submit" disabled={pending}>
          {pending ? t("scanPage.lookingUp") : t("scanPage.go")}
        </Button>
      </form>
    </div>
  );
}
