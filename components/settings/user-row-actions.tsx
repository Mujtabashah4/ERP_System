"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { changeUserRole, resetUserPassword, setUserActive } from "@/lib/actions/users";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function UserRowActions({
  userId,
  email,
  role,
  isActive,
  isSelf,
}: {
  userId: string;
  email: string;
  role: string;
  isActive: boolean;
  isSelf: boolean;
}) {
  const t = useTranslations("Settings");
  const tc = useTranslations("Common");
  const [pending, setPending] = useState(false);

  async function handleRoleChange(newRole: string) {
    setPending(true);
    const result = await changeUserRole(userId, newRole);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success(t("userRow.roleUpdated"));
  }

  async function handleToggleActive() {
    setPending(true);
    const result = await setUserActive(userId, !isActive);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success(isActive ? t("userRow.deactivated") : t("userRow.reactivated"));
  }

  async function handleResetPassword() {
    setPending(true);
    const result = await resetUserPassword(email);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success(t("userRow.resetSent"));
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={role} onValueChange={handleRoleChange} disabled={isSelf || pending}>
        <SelectTrigger size="sm" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="super_admin">{tc("roleSuperAdmin")}</SelectItem>
          <SelectItem value="admin">{tc("roleAdmin")}</SelectItem>
          <SelectItem value="moderator">{tc("roleModerator")}</SelectItem>
        </SelectContent>
      </Select>
      <Button type="button" variant="outline" size="sm" onClick={handleResetPassword} disabled={pending}>
        {t("userRow.resetPassword")}
      </Button>
      <Button
        type="button"
        variant={isActive ? "destructive" : "outline"}
        size="sm"
        onClick={handleToggleActive}
        disabled={isSelf || pending}
      >
        {isActive ? t("userRow.deactivate") : t("userRow.reactivate")}
      </Button>
    </div>
  );
}
