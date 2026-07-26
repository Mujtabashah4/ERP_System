"use client";

import { useState } from "react";
import { toast } from "sonner";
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
  const [pending, setPending] = useState(false);

  async function handleRoleChange(newRole: string) {
    setPending(true);
    const result = await changeUserRole(userId, newRole);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success("Role updated.");
  }

  async function handleToggleActive() {
    setPending(true);
    const result = await setUserActive(userId, !isActive);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success(isActive ? "User deactivated." : "User reactivated.");
  }

  async function handleResetPassword() {
    setPending(true);
    const result = await resetUserPassword(email);
    setPending(false);
    if (result.error) toast.error(result.error);
    else toast.success("Reset email sent.");
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={role} onValueChange={handleRoleChange} disabled={isSelf || pending}>
        <SelectTrigger size="sm" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="super_admin">Super Admin</SelectItem>
          <SelectItem value="admin">Admin</SelectItem>
          <SelectItem value="moderator">Moderator</SelectItem>
        </SelectContent>
      </Select>
      <Button type="button" variant="outline" size="sm" onClick={handleResetPassword} disabled={pending}>
        Reset password
      </Button>
      <Button
        type="button"
        variant={isActive ? "destructive" : "outline"}
        size="sm"
        onClick={handleToggleActive}
        disabled={isSelf || pending}
      >
        {isActive ? "Deactivate" : "Reactivate"}
      </Button>
    </div>
  );
}
