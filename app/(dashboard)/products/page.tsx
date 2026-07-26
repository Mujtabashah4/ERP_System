import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/products/product-grid";

export default async function ProductsPage() {
  const user = await requireUser();
  const supabase = await createClient();

  const { data: products, error } = await supabase
    .from("products")
    .select("id, sku, name, category, status, stock_qty, low_stock_threshold, qr_scan_count, images")
    .order("name");

  const canWrite = hasPermission(user.role, "products.write");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">Products</h1>
          <p className="text-muted-foreground">Catalog, stock, and QR codes.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/products/scan">Scan</Link>
          </Button>
          {canWrite ? (
            <Button asChild>
              <Link href="/products/new">
                <Plus className="size-4" />
                Add Product
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">Couldn&apos;t load products: {error.message}</p>
      ) : (
        <ProductGrid products={products ?? []} />
      )}
    </div>
  );
}
