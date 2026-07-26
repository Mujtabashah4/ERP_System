"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check, Package, ScanLine } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { PrintQrSheetButton } from "@/components/products/print-qr-sheet-button";

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  category: string;
  status: string;
  stock_qty: number;
  low_stock_threshold: number;
  qr_scan_count: number;
  images: string[];
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline"> = {
  active: "default",
  draft: "secondary",
  discontinued: "outline",
};

export function ProductGrid({ products }: { products: ProductRow[] }) {
  const t = useTranslations("Products");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, query]);

  const selectedProducts = useMemo(
    () => products.filter((p) => selected.has(p.id)).map((p) => ({ id: p.id, sku: p.sku, name: p.name })),
    [products, selected]
  );

  function toggleSelected(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (products.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("emptyState")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          placeholder={t("searchPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-sm"
        />
        {selected.size > 0 ? (
          <>
            <PrintQrSheetButton products={selectedProducts} />
            <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
              {t("clearSelection")}
            </Button>
          </>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {filtered.map((p) => {
          const lowStock = p.stock_qty <= p.low_stock_threshold;
          const isSelected = selected.has(p.id);
          return (
            <Link key={p.id} href={`/products/${p.id}`}>
              <Card className="h-full gap-3 py-3 transition-colors hover:border-primary">
                <div className="relative mx-3 aspect-square overflow-hidden rounded-md bg-muted">
                  {p.images[0] ? (
                    <Image src={p.images[0]} alt={p.name} fill className="object-cover" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      <Package className="size-8" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleSelected(p.id);
                    }}
                    className={cn(
                      "absolute top-1.5 left-1.5 flex size-5 items-center justify-center rounded border bg-white/90",
                      isSelected ? "border-primary bg-primary text-primary-foreground" : "border-border"
                    )}
                    aria-label={isSelected ? t("deselectForQr") : t("selectForQr")}
                  >
                    {isSelected ? <Check className="size-3.5" /> : null}
                  </button>
                </div>
                <CardContent className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{t(`status.${p.status}`)}</Badge>
                    {p.qr_scan_count > 0 ? (
                      <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <ScanLine className="size-3" />
                        {p.qr_scan_count}
                      </span>
                    ) : null}
                  </div>
                  <div className="truncate text-sm font-semibold">{p.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {p.sku} · {p.category}
                  </div>
                  <Badge variant={lowStock ? "destructive" : "outline"} className="w-fit">
                    {t("stockBadge", { qty: p.stock_qty })}
                  </Badge>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
