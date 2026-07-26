"use client";

import { useEffect, useMemo, useState } from "react";
import { useActionState } from "react";
import Image from "next/image";
import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { compressImage } from "@/lib/image-compress";
import { PRODUCT_CATEGORIES, SUBSIDY_SCHEMES } from "@/lib/validators/product";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ProductFormState } from "@/lib/actions/products";
import type { Database } from "@/lib/supabase/database.types";

type Product = Database["public"]["Tables"]["products"]["Row"];
const MAX_IMAGES = 6;

export function ProductForm({
  action,
  product,
  suggestedSku,
  existingCategories,
}: {
  action: (state: ProductFormState, formData: FormData) => Promise<ProductFormState>;
  product?: Product;
  suggestedSku?: string;
  existingCategories: string[];
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const t = useTranslations("Products");

  const [status, setStatus] = useState(product?.status ?? "active");
  const [showPricePublic, setShowPricePublic] = useState(product?.show_price_public ?? false);
  const [subsidyEligible, setSubsidyEligible] = useState(product?.subsidy_eligible ?? false);
  const [subsidySchemes, setSubsidySchemes] = useState<string[]>(product?.subsidy_schemes ?? []);
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(
    () => Object.entries((product?.specs as Record<string, string>) ?? {}).map(([key, value]) => ({ key, value }))
  );
  const [keptImages, setKeptImages] = useState<string[]>(product?.images ?? []);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [pendingPreviews, setPendingPreviews] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);

  useEffect(() => {
    return () => pendingPreviews.forEach((url) => URL.revokeObjectURL(url));
  }, [pendingPreviews]);

  useEffect(() => {
    if (state.error) toast.error(state.error);
  }, [state.error]);

  const specsJson = useMemo(() => {
    const obj: Record<string, string> = {};
    for (const { key, value } of specs) {
      if (key.trim() && value.trim()) obj[key.trim()] = value.trim();
    }
    return JSON.stringify(obj);
  }, [specs]);

  const totalImageCount = keptImages.length + pendingFiles.length;
  const categoryOptions = existingCategories.length > 0 ? existingCategories : PRODUCT_CATEGORIES;

  function addSpecRow() {
    setSpecs((s) => [...s, { key: "", value: "" }]);
  }

  function updateSpecRow(index: number, field: "key" | "value", value: string) {
    setSpecs((s) => s.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function removeSpecRow(index: number) {
    setSpecs((s) => s.filter((_, i) => i !== index));
  }

  function toggleSubsidyScheme(scheme: string) {
    setSubsidySchemes((s) => (s.includes(scheme) ? s.filter((v) => v !== scheme) : [...s, scheme]));
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const room = MAX_IMAGES - totalImageCount;
    if (room <= 0 || files.length === 0) return;

    setCompressing(true);
    try {
      const toAdd = files.slice(0, room);
      const compressed = await Promise.all(toAdd.map((f) => compressImage(f)));
      const compressedFiles = compressed.map(
        (blob, i) => new File([blob], toAdd[i].name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" })
      );
      setPendingFiles((f) => [...f, ...compressedFiles]);
      setPendingPreviews((p) => [...p, ...compressedFiles.map((f) => URL.createObjectURL(f))]);
    } finally {
      setCompressing(false);
    }
  }

  function removeKeptImage(url: string) {
    setKeptImages((imgs) => imgs.filter((u) => u !== url));
  }

  function removePendingImage(index: number) {
    setPendingFiles((f) => f.filter((_, i) => i !== index));
    setPendingPreviews((p) => {
      URL.revokeObjectURL(p[index]);
      return p.filter((_, i) => i !== index);
    });
  }

  function handleFormAction(formData: FormData) {
    formData.delete("images");
    for (const file of pendingFiles) formData.append("images", file);
    formAction(formData);
  }

  const errorEntries = Object.entries(errors);

  return (
    <form action={handleFormAction} className="flex flex-col gap-8">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
      ) : null}
      {errorEntries.length > 0 ? (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <p className="font-medium">{t("form.saveErrorsHeading")}</p>
          <ul className="list-inside list-disc">
            {errorEntries.map(([field, message]) => (
              <li key={field}>
                {field.replace(/_/g, " ")}: {message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="specs" value={specsJson} />
      {showPricePublic ? <input type="hidden" name="show_price_public" value="on" /> : null}
      {subsidyEligible ? <input type="hidden" name="subsidy_eligible" value="on" /> : null}
      {subsidySchemes.map((s) => (
        <input key={s} type="hidden" name="subsidy_schemes" value={s} />
      ))}
      {keptImages.map((url) => (
        <input key={url} type="hidden" name="keep_images" value={url} />
      ))}

      <FieldSet>
        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="sku">{t("form.sku")}</FieldLabel>
            <Input
              id="sku"
              name="sku"
              placeholder={t("form.skuPlaceholder")}
              defaultValue={product?.sku ?? suggestedSku}
              required
            />
            {errors.sku ? <FieldError errors={[{ message: errors.sku }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="category">{t("form.category")}</FieldLabel>
            <Input id="category" name="category" list="category-options" defaultValue={product?.category} required />
            <datalist id="category-options">
              {categoryOptions.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            {errors.category ? <FieldError errors={[{ message: errors.category }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="name">{t("form.nameEn")}</FieldLabel>
            <Input id="name" name="name" defaultValue={product?.name} required />
            {errors.name ? <FieldError errors={[{ message: errors.name }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="name_ur">{t("form.nameUr")}</FieldLabel>
            <Input id="name_ur" name="name_ur" dir="rtl" defaultValue={product?.name_ur ?? ""} />
          </Field>
        </FieldGroup>

        <Field>
          <FieldLabel htmlFor="short_description">{t("form.shortDescription")}</FieldLabel>
          <Input id="short_description" name="short_description" defaultValue={product?.short_description ?? ""} />
        </Field>
        <Field>
          <FieldLabel htmlFor="description">{t("form.description")}</FieldLabel>
          <Textarea id="description" name="description" defaultValue={product?.description ?? ""} rows={4} />
        </Field>

        <Field>
          <FieldLabel>{t("detail.specs")}</FieldLabel>
          <div className="flex flex-col gap-2">
            {specs.map((row, i) => (
              <div key={i} className="flex items-center gap-2">
                <Input
                  placeholder={t("form.specKeyPlaceholder")}
                  value={row.key}
                  onChange={(e) => updateSpecRow(i, "key", e.target.value)}
                  className="flex-1"
                />
                <Input
                  placeholder={t("form.specValuePlaceholder")}
                  value={row.value}
                  onChange={(e) => updateSpecRow(i, "value", e.target.value)}
                  className="flex-1"
                />
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeSpecRow(i)}>
                  <X className="size-4" />
                </Button>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={addSpecRow} className="self-start">
              <Plus className="size-3.5" />
              {t("form.addSpec")}
            </Button>
          </div>
        </Field>

        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="price">{t("form.price")}</FieldLabel>
            <Input id="price" name="price" type="number" min="0" step="0.01" defaultValue={product?.price ?? ""} />
            {errors.price ? <FieldError errors={[{ message: errors.price }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="status">{t("form.status")}</FieldLabel>
            <Select value={status} onValueChange={(v) => setStatus(v as typeof status)}>
              <SelectTrigger id="status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">{t("status.active")}</SelectItem>
                <SelectItem value="draft">{t("status.draft")}</SelectItem>
                <SelectItem value="discontinued">{t("status.discontinued")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="stock_qty">{t("form.stockQty")}</FieldLabel>
            <Input id="stock_qty" name="stock_qty" type="number" min="0" defaultValue={product?.stock_qty ?? 0} />
          </Field>
          <Field>
            <FieldLabel htmlFor="low_stock_threshold">{t("form.lowStockThreshold")}</FieldLabel>
            <Input
              id="low_stock_threshold"
              name="low_stock_threshold"
              type="number"
              min="0"
              defaultValue={product?.low_stock_threshold ?? 1}
            />
          </Field>
        </FieldGroup>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowPricePublic((v) => !v)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              showPricePublic ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"
            )}
          >
            {t("form.showPricePublic")}
          </button>
          <button
            type="button"
            onClick={() => setSubsidyEligible((v) => !v)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
              subsidyEligible ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground"
            )}
          >
            {t("form.subsidyEligible")}
          </button>
        </div>

        {subsidyEligible ? (
          <Field>
            <FieldLabel>{t("form.subsidySchemes")}</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {SUBSIDY_SCHEMES.map((scheme) => (
                <button
                  key={scheme}
                  type="button"
                  onClick={() => toggleSubsidyScheme(scheme)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    subsidySchemes.includes(scheme)
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-foreground"
                  )}
                >
                  {scheme}
                </button>
              ))}
            </div>
          </Field>
        ) : null}

        <Field>
          <FieldLabel>{t("form.images", { count: totalImageCount, max: MAX_IMAGES })}</FieldLabel>
          <div className="flex flex-wrap gap-3">
            {keptImages.map((url) => (
              <div key={url} className="relative size-24 overflow-hidden rounded-lg border border-border">
                <Image src={url} alt="" fill className="object-cover" unoptimized />
                <button
                  type="button"
                  onClick={() => removeKeptImage(url)}
                  className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {pendingPreviews.map((url, i) => (
              <div key={url} className="relative size-24 overflow-hidden rounded-lg border border-border">
                <Image src={url} alt="" fill className="object-cover" unoptimized />
                <button
                  type="button"
                  onClick={() => removePendingImage(i)}
                  className="absolute top-1 right-1 rounded-full bg-black/60 p-0.5 text-white"
                >
                  <X className="size-3" />
                </button>
              </div>
            ))}
            {totalImageCount < MAX_IMAGES ? (
              <label className="flex size-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-xs text-muted-foreground hover:bg-muted">
                <Plus className="size-4" />
                {compressing ? t("form.compressing") : t("form.addPhoto")}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleFileSelect}
                  disabled={compressing}
                />
              </label>
            ) : null}
          </div>
        </Field>
      </FieldSet>

      <Button type="submit" disabled={pending || compressing} className="self-start">
        {pending ? t("form.saving") : t("form.save")}
      </Button>
    </form>
  );
}
