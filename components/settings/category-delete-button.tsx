"use client";

import { useState } from "react";
import { toast } from "sonner";
import { softDeleteCategory } from "@/lib/actions/categories";
import { Button } from "@/components/ui/button";

export function CategoryDeleteButton({ id }: { id: string }) {
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    const result = await softDeleteCategory(id);
    setPending(false);
    if (result.error) toast.error(result.error);
  }

  return (
    <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={handleClick} disabled={pending}>
      Remove
    </Button>
  );
}
