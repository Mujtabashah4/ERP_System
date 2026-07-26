import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UsersTab } from "@/components/settings/users-tab";
import { OrgSettingsForm } from "@/components/settings/org-settings-form";
import { CategoriesTab } from "@/components/settings/categories-tab";
import { DataTab } from "@/components/settings/data-tab";

export default async function SettingsPage() {
  const user = await requirePermission("settings.manage");
  const supabase = await createClient();
  const { data: orgSettings } = await supabase.from("org_settings").select("*").eq("id", 1).single();

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">Settings</h1>
        <p className="text-muted-foreground">Users, organization defaults, categories, and your data.</p>
      </div>

      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="organization">Organization</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <UsersTab currentUserId={user.id} />
        </TabsContent>

        <TabsContent value="organization">
          {orgSettings ? (
            <OrgSettingsForm settings={orgSettings} />
          ) : (
            <p className="text-sm text-destructive">Couldn&apos;t load organization settings.</p>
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
