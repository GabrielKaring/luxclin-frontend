"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { toStaffRole, type User } from "@/shared/types/user";
import { activeToggleOpensEdit } from "../lib/roles";
import { useResendUserInvite, useUpdateUser } from "./useUsers";

export function useUserActions(openEdit: (user: User, isActive: boolean) => void) {
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);
  const updateUser = useUpdateUser();
  const resendInvite = useResendUserInvite();
  const showError = useMutationErrorToast();

  async function whileBusy(user: User, action: () => Promise<void>) {
    setBusyIds((ids) => [...ids, user.id]);

    try {
      await action();
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== user.id));
    }
  }

  async function setActive(user: User, activating: boolean): Promise<boolean> {
    let succeeded = false;

    await whileBusy(user, async () => {
      try {
        await updateUser.mutateAsync({
          id: user.id,
          data: {
            name: user.name,
            role: toStaffRole(user.roles[0]),
            is_active: activating,
          },
        });
        toast.success(`${user.name} foi ${activating ? "reativado" : "desativado"}.`);
        succeeded = true;
      } catch (err) {
        if (err instanceof Error) showError(err);
        else toast.error("Erro ao atualizar usuário.");
      }
    });

    return succeeded;
  }

  async function toggleActive(user: User) {
    const activating = !user.is_active;
    if (activeToggleOpensEdit(user)) {
      openEdit(user, activating);
      return;
    }

    if (!activating) {
      setDeactivateTarget(user);
      return;
    }

    await setActive(user, true);
  }

  async function confirmDeactivate() {
    if (!deactivateTarget) return;

    if (await setActive(deactivateTarget, false)) setDeactivateTarget(null);
  }

  async function resend(user: User) {
    await whileBusy(user, async () => {
      await resendInvite.mutateAsync(user).catch(() => undefined);
    });
  }

  return {
    isBusy: (user: User) => busyIds.includes(user.id),
    toggleActive,
    deactivateTarget,
    confirmDeactivate,
    cancelDeactivate: () => setDeactivateTarget(null),
    resend,
  };
}
