import Link from "next/link";
import { Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProductGrid } from "@/components/products/product-grid";

export default async function ProductsPage() {
  const user = await requireUser();
  const t = await getTranslations("Products");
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
          <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/products/scan">{t("scan")}</Link>
          </Button>
          {canWrite ? (
            <Button asChild>
              <Link href="/products/new">
                <Plus className="size-4" />
                {t("addProduct")}
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{t("loadError", { message: error.message })}</p>
      ) : (
        <ProductGrid products={products ?? []} />
      )}
    </div>
  );
}
