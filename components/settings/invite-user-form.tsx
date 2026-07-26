"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { inviteUser } from "@/lib/actions/users";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function InviteUserForm() {
  const [state, formAction, pending] = useActionState(inviteUser, {});
  const [formKey, setFormKey] = useState(0);

  // React-endorsed "adjust state when a value changes" pattern (setState
  // during render, not in an effect) — resetting the form after a
  // successful invite is deriving state from `state`, not a side effect.
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state.success) setFormKey((k) => k + 1);
  }

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.success) toast.success("Invite sent.");
  }, [state]);

  return (
    <form key={formKey} action={formAction} className="flex flex-col gap-3">
      <FieldGroup className="sm:grid sm:grid-cols-3 sm:gap-3 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="full_name">Full name</FieldLabel>
          <Input id="full_name" name="full_name" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" name="email" type="email" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="role">Role</FieldLabel>
          <Select name="role" defaultValue="moderator">
            <SelectTrigger id="role" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="super_admin">Super Admin</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
              <SelectItem value="moderator">Moderator</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Sending…" : "Send invite"}
      </Button>
    </form>
  );
}
