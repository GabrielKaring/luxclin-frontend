"use client";

import { useRouter } from "next/navigation";
import { useCan } from "@/shared/providers/permissions-provider";

export interface AdjustPermissionsAction {
  label: string;
  onClick: () => void;
}

export function useAdjustPermissionsAction(): AdjustPermissionsAction | undefined {
  const router = useRouter();
  const managesTeam = useCan("settings.manage-team");

  if (!managesTeam) return undefined;

  return {
    label: "Ajustar permissões",
    onClick: () => router.push("/settings?section=permissions"),
  };
}
