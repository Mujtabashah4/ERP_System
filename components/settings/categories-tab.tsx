import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CategoryForm } from "@/components/settings/category-form";
import { CategoryDeleteButton } from "@/components/settings/category-delete-button";

export async function CategoriesTab() {
  const supabase = await createClient();
  const { data: categories, error } = await supabase
    .from("ledger_categories")
    .select("id, name, name_ur, kind, color, is_system")
    .is("deleted_at", null)
    .order("sort_order");

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Add category</CardTitle>
        </CardHeader>
        <CardContent>
          <CategoryForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ledger categories</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {error ? (
            <p className="text-sm text-destructive">Couldn&apos;t load categories: {error.message}</p>
          ) : (
            (categories ?? []).map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div className="flex items-center gap-2">
                  <span className="size-3 rounded-full" style={{ backgroundColor: c.color }} />
                  <span className="font-medium">{c.name}</span>
                  {c.name_ur ? <span className="font-urdu text-sm text-muted-foreground">{c.name_ur}</span> : null}
                  <Badge variant="outline">{c.kind}</Badge>
                  {c.is_system ? <Badge variant="secondary">system</Badge> : null}
                </div>
                {!c.is_system ? <CategoryDeleteButton id={c.id} /> : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
