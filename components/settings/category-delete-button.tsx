"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { softDeleteCategory } from "@/lib/actions/categories";
import { Button } from "@/components/ui/button";

export function CategoryDeleteButton({ id }: { id: string }) {
  const t = useTranslations("Settings");
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    const result = await softDeleteCategory(id);
    setPending(false);
    if (result.error) toast.error(result.error);
  }

  return (
    <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={handleClick} disabled={pending}>
      {t("categoryDelete.remove")}
    </Button>
  );
}
