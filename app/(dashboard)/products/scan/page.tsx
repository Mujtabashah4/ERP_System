import { requirePermission } from "@/lib/auth";
import { QrScannerClient } from "@/components/products/qr-scanner-client";

export default async function ScanProductPage() {
  await requirePermission("products.read");
  return <QrScannerClient />;
}
