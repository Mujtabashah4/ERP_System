"use client";

import { useActionState } from "react";
import { softDeleteProduct } from "@/lib/actions/products";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";

export function DeleteProductForm({ productId }: { productId: string }) {
  const [state, formAction, pending] = useActionState(softDeleteProduct, {});

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="id" value={productId} />
      <p className="text-sm text-muted-foreground">
        Marks this product discontinued and removes it from the catalog and public page. It stays in
        every past booking and report — nothing is deleted.
      </p>
      {state.error ? <FieldError errors={[{ message: state.error }]} /> : null}
      <div>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Discontinuing…" : "Discontinue product"}
        </Button>
      </div>
    </form>
  );
}
