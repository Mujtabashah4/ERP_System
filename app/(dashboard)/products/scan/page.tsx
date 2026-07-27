import { requirePagePermission } from "@/lib/auth";
import { QrScannerClient } from "@/components/products/qr-scanner-client";

export default async function ScanProductPage() {
  await requirePagePermission("products.read");
  return <QrScannerClient />;
}
