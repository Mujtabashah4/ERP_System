"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { productSchema, type ProductInput } from "@/lib/validators/product";

export type ProductFormState = {
  error?: string;
  fieldErrors?: Partial<Record<keyof ProductInput, string>>;
};

const MAX_IMAGES = 6;

// FormData.get() returns null for an absent field and "" for an empty one
// — normalize both to undefined so z.coerce fields don't misparse "" as 0.
function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

function parseSpecs(formData: FormData): Record<string, string> {
  const raw = formData.get("specs");
  if (typeof raw !== "string" || !raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed).filter(
          ([k, v]) => typeof k === "string" && typeof v === "string" && k.trim() && v.trim()
        )
      ) as Record<string, string>;
    }
  } catch {
    // Malformed hidden-input JSON shouldn't fail the whole save — specs is
    // a nice-to-have, not load-bearing data.
  }
  return {};
}

function parseProductForm(formData: FormData) {
  return productSchema.safeParse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    name_ur: optionalStr(formData, "name_ur"),
    category: formData.get("category"),
    short_description: optionalStr(formData, "short_description"),
    description: optionalStr(formData, "description"),
    specs: parseSpecs(formData),
    price: optionalStr(formData, "price"),
    show_price_public: formData.get("show_price_public") === "on",
    subsidy_eligible: formData.get("subsidy_eligible") === "on",
    subsidy_schemes: formData.getAll("subsidy_schemes"),
    stock_qty: optionalStr(formData, "stock_qty") ?? 0,
    low_stock_threshold: optionalStr(formData, "low_stock_threshold") ?? 1,
    status: optionalStr(formData, "status") ?? "active",
  });
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

async function uploadProductImages(
  supabase: ServerSupabase,
  productId: string,
  files: File[]
): Promise<string[]> {
  const urls: string[] = [];
  for (const [i, file] of files.entries()) {
    const path = `${productId}/${Date.now()}-${i}.jpg`;
    const { error } = await supabase.storage
      .from("product-images")
      .upload(path, file, { contentType: "image/jpeg", upsert: true });
    if (error) throw new Error(error.message);
    const { data } = supabase.storage.from("product-images").getPublicUrl(path);
    urls.push(data.publicUrl);
  }
  return urls;
}

function extractNewImageFiles(formData: FormData): File[] {
  return formData.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
}

/** Looks up a product id by exact SKU, for the scan page's manual fallback. */
export async function findProductBySku(sku: string): Promise<{ id: string } | { error: string }> {
  await requirePermission("products.read");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .select("id")
    .eq("sku", sku.trim())
    .is("deleted_at", null)
    .maybeSingle();

  if (error) return { error: error.message };
  if (!data) return { error: `No product with SKU "${sku}".` };
  return { id: data.id };
}

/** Next `RK-P-###` after the highest existing sequential product code. */
export async function suggestProductSku(): Promise<string> {
  await requirePermission("products.read");
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("sku")
    .like("sku", "RK-P-%")
    .order("sku", { ascending: false })
    .limit(1);

  const last = data?.[0]?.sku;
  const lastNum = last ? parseInt(last.split("-").pop() ?? "0", 10) : 0;
  const next = Number.isFinite(lastNum) ? lastNum + 1 : 1;
  return `RK-P-${String(next).padStart(3, "0")}`;
}

export async function createProduct(
  _prevState: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  const user = await requirePermission("products.write");
  const parsed = parseProductForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as ProductFormState["fieldErrors"] };
  }

  const supabase = await createClient();
  const { data: product, error } = await supabase
    .from("products")
    .insert({
      sku: parsed.data.sku,
      name: parsed.data.name,
      name_ur: parsed.data.name_ur || null,
      category: parsed.data.category,
      short_description: parsed.data.short_description || null,
      description: parsed.data.description || null,
      specs: parsed.data.specs,
      price: parsed.data.price ?? null,
      show_price_public: parsed.data.show_price_public,
      subsidy_eligible: parsed.data.subsidy_eligible,
      subsidy_schemes: parsed.data.subsidy_schemes,
      stock_qty: parsed.data.stock_qty,
      low_stock_threshold: parsed.data.low_stock_threshold,
      status: parsed.data.status,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  const newImages = extractNewImageFiles(formData).slice(0, MAX_IMAGES);
  if (newImages.length > 0) {
    try {
      const urls = await uploadProductImages(supabase, product.id, newImages);
      const { error: imageError } = await supabase
        .from("products")
        .update({ images: urls })
        .eq("id", product.id);
      if (imageError) return { error: imageError.message };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Image upload failed." };
    }
  }

  revalidatePath("/products");
  redirect(`/products/${product.id}`);
}

export async function updateProduct(
  id: string,
  _prevState: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  await requirePermission("products.write");
  const parsed = parseProductForm(formData);

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors as ProductFormState["fieldErrors"] };
  }

  const supabase = await createClient();
  const keptImages = formData.getAll("keep_images").filter((v): v is string => typeof v === "string");
  const newImages = extractNewImageFiles(formData);
  const remainingSlots = Math.max(0, MAX_IMAGES - keptImages.length);

  let images = keptImages;
  if (newImages.length > 0 && remainingSlots > 0) {
    try {
      const urls = await uploadProductImages(supabase, id, newImages.slice(0, remainingSlots));
      images = [...keptImages, ...urls];
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Image upload failed." };
    }
  }

  const { error } = await supabase
    .from("products")
    .update({
      sku: parsed.data.sku,
      name: parsed.data.name,
      name_ur: parsed.data.name_ur || null,
      category: parsed.data.category,
      short_description: parsed.data.short_description || null,
      description: parsed.data.description || null,
      specs: parsed.data.specs,
      price: parsed.data.price ?? null,
      show_price_public: parsed.data.show_price_public,
      subsidy_eligible: parsed.data.subsidy_eligible,
      subsidy_schemes: parsed.data.subsidy_schemes,
      stock_qty: parsed.data.stock_qty,
      low_stock_threshold: parsed.data.low_stock_threshold,
      status: parsed.data.status,
      images,
    })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/products");
  revalidatePath(`/products/${id}`);
  redirect(`/products/${id}`);
}

export type DeleteProductState = { error?: string };

export async function softDeleteProduct(
  _prevState: DeleteProductState,
  formData: FormData
): Promise<DeleteProductState> {
  await requirePermission("products.delete");
  const id = formData.get("id");
  if (typeof id !== "string" || !id) {
    return { error: "Missing product id." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/products");
  redirect("/products");
}
