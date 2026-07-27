import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createProduct, suggestProductSku } from "@/lib/actions/products";
import { ProductForm } from "@/components/products/product-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewProductPage() {
  await requirePagePermission("products.write");
  const t = await getTranslations("Products");
  const supabase = await createClient();
  const [{ data: categoryRows }, suggestedSku] = await Promise.all([
    supabase.from("products").select("category").order("category"),
    suggestProductSku(),
  ]);
  const existingCategories = Array.from(new Set((categoryRows ?? []).map((r) => r.category)));

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("addProduct")}</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("detail.tabDetails")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ProductForm action={createProduct} existingCategories={existingCategories} suggestedSku={suggestedSku} />
        </CardContent>
      </Card>
    </div>
  );
}
