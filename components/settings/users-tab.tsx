import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InviteUserForm } from "@/components/settings/invite-user-form";
import { UserRowActions } from "@/components/settings/user-row-actions";

export async function UsersTab({ currentUserId }: { currentUserId: string }) {
  const t = await getTranslations("Settings");
  const supabase = await createClient();
  const { data: profiles, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active")
    .order("full_name");

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("users.inviteTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <InviteUserForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("users.listTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {error ? (
            <p className="text-sm text-destructive">{t("users.loadError", { message: error.message })}</p>
          ) : (
            (profiles ?? []).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div>
                  <div className="flex items-center gap-2 font-medium">
                    {p.full_name}
                    {!p.is_active ? <Badge variant="destructive">{t("users.inactiveBadge")}</Badge> : null}
                    {p.id === currentUserId ? <Badge variant="outline">{t("users.youBadge")}</Badge> : null}
                  </div>
                  <div className="text-xs text-muted-foreground">{p.email}</div>
                </div>
                <UserRowActions
                  userId={p.id}
                  email={p.email}
                  role={p.role}
                  isActive={p.is_active}
                  isSelf={p.id === currentUserId}
                />
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
