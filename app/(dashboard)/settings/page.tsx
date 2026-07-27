import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UsersTab } from "@/components/settings/users-tab";
import { OrgSettingsForm } from "@/components/settings/org-settings-form";
import { CategoriesTab } from "@/components/settings/categories-tab";
import { DataTab } from "@/components/settings/data-tab";

export default async function SettingsPage() {
  const user = await requirePagePermission("settings.manage");
  const t = await getTranslations("Settings");
  const supabase = await createClient();
  const { data: orgSettings } = await supabase.from("org_settings").select("*").eq("id", 1).single();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">{t("tabs.users")}</TabsTrigger>
          <TabsTrigger value="organization">{t("tabs.organization")}</TabsTrigger>
          <TabsTrigger value="categories">{t("tabs.categories")}</TabsTrigger>
          <TabsTrigger value="data">{t("tabs.data")}</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <UsersTab currentUserId={user.id} />
        </TabsContent>

        <TabsContent value="organization">
          {orgSettings ? (
            <OrgSettingsForm settings={orgSettings} />
          ) : (
            <p className="text-sm text-destructive">{t("orgLoadError")}</p>
          )}
        </TabsContent>

        <TabsContent value="categories">
          <CategoriesTab />
        </TabsContent>

        <TabsContent value="data">
          <DataTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
