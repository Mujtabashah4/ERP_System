"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { softDeleteProduct } from "@/lib/actions/products";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

export function DeleteProductForm({ productId }: { productId: string }) {
  const [state, formAction, pending] = useActionState(softDeleteProduct, {});
  const t = useTranslations("Products");

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={productId} />
      <p className="text-sm text-muted-foreground">{t("deleteForm.description")}</p>
      {state.error ? <FieldError errors={[{ message: state.error }]} /> : null}
      <div>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? t("deleteForm.pending") : t("deleteForm.submit")}
        </Button>
      </div>
    </form>
  );
}
