"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { createCategory } from "@/lib/actions/categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function CategoryForm() {
  const [state, formAction, pending] = useActionState(createCategory, {});
  const [formKey, setFormKey] = useState(0);

  // React-endorsed "adjust state when a value changes" pattern (setState
  // during render, not in an effect) — resetting the form after a
  // successful add is deriving state from `state`, not a side effect.
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state.success) setFormKey((k) => k + 1);
  }

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.success) toast.success("Category added.");
  }, [state]);

  return (
    <form key={formKey} action={formAction} className="flex flex-col gap-3">
      <FieldGroup className="sm:grid sm:grid-cols-4 sm:gap-3 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="cat_name">Name</FieldLabel>
          <Input id="cat_name" name="name" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="cat_name_ur">Name (Urdu)</FieldLabel>
          <Input id="cat_name_ur" name="name_ur" dir="rtl" />
        </Field>
        <Field>
          <FieldLabel htmlFor="cat_kind">Kind</FieldLabel>
          <Select name="kind" defaultValue="expense">
            <SelectTrigger id="cat_kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expense">Expense</SelectItem>
              <SelectItem value="income">Income</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="cat_color">Color</FieldLabel>
          <Input id="cat_color" name="color" type="color" defaultValue="#64748b" className="h-9 w-full p-1" />
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Adding…" : "Add category"}
      </Button>
    </form>
  );
}
