import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Pencil, Package } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { requireUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditHistoryList } from "@/components/audit-history-list";
import { DeleteProductForm } from "@/components/products/delete-product-form";
import { ProductQrPanel } from "@/components/products/product-qr-panel";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  active: "default",
  draft: "secondary",
  discontinued: "outline",
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{value}</div>
    </div>
  );
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const t = await getTranslations("Products");
  const { id } = await params;
  const supabase = await createClient();

  const { data: product } = await supabase.from("products").select("*").eq("id", id).single();

  if (!product) {
    notFound();
  }

  const canWrite = hasPermission(user.role, "products.write");
  const canDelete = hasPermission(user.role, "products.delete");
  const canSeeAudit = hasPermission(user.role, "audit.read");
  const lowStock = product.stock_qty <= product.low_stock_threshold;
  const specs = Object.entries((product.specs as Record<string, string>) ?? {});

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl text-primary">{product.name}</h1>
            <Badge variant={STATUS_VARIANT[product.status] ?? "outline"}>{t(`status.${product.status}`)}</Badge>
          </div>
          <p className="text-muted-foreground">
            {product.sku} · {product.category}
            {product.name_ur ? ` · ${product.name_ur}` : ""}
          </p>
        </div>
        {canWrite ? (
          <Button asChild variant="outline">
            <Link href={`/products/${id}/edit`}>
              <Pencil className="size-4" />
              {t("detail.edit")}
            </Link>
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">{t("detail.tabDetails")}</TabsTrigger>
          <TabsTrigger value="qr">{t("detail.tabQr")}</TabsTrigger>
          {canSeeAudit ? <TabsTrigger value="history">{t("detail.tabHistory")}</TabsTrigger> : null}
        </TabsList>

        <TabsContent value="details" className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{t("detail.overview")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {product.short_description ? (
                  <p className="text-sm">{product.short_description}</p>
                ) : null}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <Field label={t("detail.price")} value={product.price != null ? formatPkr(product.price) : "—"} />
                  <Field
                    label={t("detail.publicPrice")}
                    value={product.show_price_public ? t("detail.shown") : t("detail.hidden")}
                  />
                  <Field
                    label={t("detail.stock")}
                    value={t("detail.stockValue", { qty: product.stock_qty, threshold: product.low_stock_threshold })}
                  />
                  <Field
                    label={t("detail.subsidy")}
                    value={
                      product.subsidy_eligible
                        ? product.subsidy_schemes.length > 0
                          ? product.subsidy_schemes.join(", ")
                          : t("detail.eligible")
                        : t("detail.notEligible")
                    }
                  />
                  <Field
                    label={t("detail.scans")}
                    value={t("detail.scansValue", { count: product.qr_scan_count })}
                  />
                </div>
                {product.description ? (
                  <div className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {product.description}
                  </div>
                ) : null}
                {specs.length > 0 ? (
                  <div>
                    <div className="mb-2 text-xs font-medium text-muted-foreground">{t("detail.specs")}</div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                      {specs.map(([key, value]) => (
                        <div key={key} className="contents">
                          <dt className="text-muted-foreground">{key}</dt>
                          <dd className="col-span-1">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("detail.photos")}</CardTitle>
              </CardHeader>
              <CardContent>
                {product.images.length === 0 ? (
                  <div className="flex aspect-square items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Package className="size-10" />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {product.images.map((url) => (
                      <div key={url} className="relative aspect-square overflow-hidden rounded-md bg-muted">
                        <Image src={url} alt={product.name} fill className="object-cover" unoptimized />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {lowStock ? (
            <Card className="border-destructive/40">
              <CardContent className="flex items-center gap-2 text-sm text-destructive">
                {t("detail.lowStockWarning")}
              </CardContent>
            </Card>
          ) : null}

          {canDelete && product.status !== "discontinued" ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("detail.discontinue")}</CardTitle>
              </CardHeader>
              <CardContent>
                <DeleteProductForm productId={product.id} />
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="qr">
          <ProductQrPanel productId={product.id} sku={product.sku} name={product.name} />
        </TabsContent>

        {canSeeAudit ? (
          <TabsContent value="history">
            <AuditHistoryList tableName="products" recordId={id} />
          </TabsContent>
        ) : null}
      </Tabs>
    </div>
  );
}
