import { Card, CardContent } from "@/components/ui/card";

export function ProductQrPanel({ productId }: { productId: string; sku: string; name: string }) {
  return (
    <Card>
      <CardContent className="text-sm text-muted-foreground">
        QR download and print-sheet generation for {productId} — coming next.
      </CardContent>
    </Card>
  );
}
