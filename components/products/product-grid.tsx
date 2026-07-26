"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Package, ScanLine } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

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
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, query]);

  if (products.length === 0) {
    return (
      <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        No products yet.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Input
        placeholder="Search by name, SKU, or category"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-sm"
      />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {filtered.map((p) => {
          const lowStock = p.stock_qty <= p.low_stock_threshold;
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
                </div>
                <CardContent className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{p.status}</Badge>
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
                    stock: {p.stock_qty}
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
