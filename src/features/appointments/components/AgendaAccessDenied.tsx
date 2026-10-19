"use client";

import { accessRestriction } from "@/shared/lib/http-error";
import { AccessRestrictionNotice, LuxAccessDenied, LuxPageHeader } from "@/shared/ui";

export function AgendaAccessDenied({ error }: Readonly<{ error: unknown }>) {
  const restriction = accessRestriction(error);

  return (
    <div>
      <LuxPageHeader title="Agenda" />
      {restriction ? (
        <AccessRestrictionNotice restriction={restriction} />
      ) : (
        <LuxAccessDenied message="Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele." />
      )}
    </div>
  );
}
