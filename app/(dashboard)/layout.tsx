import { requireUser } from "@/lib/auth";
import { DashboardNav } from "@/components/dashboard-nav";
import { DashboardHeader } from "@/components/dashboard-header";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();

  return (
    <div className="flex min-h-svh w-full">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-14 items-center px-4 font-display text-xl text-sidebar-primary">
          RK Engineering
        </div>
        <DashboardNav role={user.role} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader fullName={user.fullName} role={user.role} />
        <main className="flex-1 overflow-y-auto bg-background">{children}</main>
      </div>
    </div>
  );
}
