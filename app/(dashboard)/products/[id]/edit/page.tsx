import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { updateProduct } from "@/lib/actions/products";
import { ProductForm } from "@/components/products/product-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("products.write");
  const t = await getTranslations("Products");
  const { id } = await params;

  const supabase = await createClient();
  const [{ data: product }, { data: categoryRows }] = await Promise.all([
    supabase.from("products").select("*").eq("id", id).single(),
    supabase.from("products").select("category").order("category"),
  ]);

  if (!product) {
    notFound();
  }

  const existingCategories = Array.from(new Set((categoryRows ?? []).map((r) => r.category)));

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("editHeading", { name: product.name })}</h1>
      </div>
      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>{t("detail.tabDetails")}</CardTitle>
        </CardHeader>
        <CardContent>
          <ProductForm
            action={updateProduct.bind(null, id)}
            product={product}
            existingCategories={existingCategories}
          />
        </CardContent>
      </Card>
    </div>
  );
}
