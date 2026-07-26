import { notFound } from "next/navigation";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { ProductScanLogger } from "@/components/products/product-scan-logger";

export const revalidate = 300;

export default async function PublicProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: product } = await supabase.from("public_products").select("*").eq("id", id).single();

  if (!product || !product.name) {
    notFound();
  }

  const images = product.images ?? [];
  const specs = Object.entries((product.specs as Record<string, string> | null) ?? {});
  const subsidySchemes = product.subsidy_schemes ?? [];

  return (
    <div className="mx-auto flex min-h-svh w-full max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <ProductScanLogger productId={id} />

      <header className="flex items-center gap-2">
        <div className="flex size-8 items-center justify-center rounded-md bg-primary font-display text-sm text-primary-foreground">
          RK
        </div>
        <span className="font-display text-lg text-primary">RK Engineering</span>
      </header>

      {images[0] ? (
        <div className="aspect-square w-full overflow-hidden rounded-xl bg-muted">
          <Image
            src={images[0]}
            alt={product.name}
            width={800}
            height={800}
            className="size-full object-cover"
            unoptimized
            priority
          />
        </div>
      ) : null}

      {images.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto">
          {images.slice(1).map((url) => (
            <div key={url} className="size-16 shrink-0 overflow-hidden rounded-md bg-muted">
              <Image src={url} alt="" width={64} height={64} className="size-full object-cover" unoptimized />
            </div>
          ))}
        </div>
      ) : null}

      <div>
        {product.category ? (
          <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {product.category}
          </span>
        ) : null}
        <h1 className="font-display text-3xl text-primary">{product.name}</h1>
        {product.name_ur ? (
          <p dir="rtl" className="font-urdu text-xl">
            {product.name_ur}
          </p>
        ) : null}
      </div>

      {product.price != null ? <div className="text-2xl font-semibold">{formatPkr(product.price)}</div> : null}

      {product.subsidy_eligible ? (
        <div className="flex flex-wrap gap-2">
          {(subsidySchemes.length > 0 ? subsidySchemes : ["Subsidy eligible"]).map((s) => (
            <span key={s} className="rounded-full bg-income/10 px-3 py-1 text-xs font-medium text-income">
              {s}
            </span>
          ))}
        </div>
      ) : null}

      {product.short_description ? <p className="text-sm text-muted-foreground">{product.short_description}</p> : null}
      {product.description ? <p className="text-sm whitespace-pre-wrap">{product.description}</p> : null}

      {specs.length > 0 ? (
        <div className="rounded-lg border border-border p-4">
          <h2 className="mb-2 text-sm font-semibold">Specifications</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {specs.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-muted-foreground">{key}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      <footer className="mt-auto pt-6 text-center text-xs text-muted-foreground">RK Engineering</footer>
    </div>
  );
}
