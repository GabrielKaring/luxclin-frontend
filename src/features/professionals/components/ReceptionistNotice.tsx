"use client";

import Link from "next/link";
import { useCan } from "@/shared/providers/permissions-provider";

export function ReceptionistNotice() {
  const managesTeam = useCan("settings.manage-team");

  return (
    <p className="text-body-sm rounded-lg bg-info-bg p-3 text-info-fg">
      A recepcionista que atende só abre o prontuário e vê a própria comissão se isso estiver
      liberado para o papel em{" "}
      {managesTeam ? (
        <Link href="/settings?section=permissions" className="font-semibold underline">
          Permissões
        </Link>
      ) : (
        "Permissões"
      )}
      .
    </p>
  );
}
