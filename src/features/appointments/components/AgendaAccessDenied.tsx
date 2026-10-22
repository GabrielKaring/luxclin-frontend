"use client";

import { AccessDeniedNotice, LuxPageHeader } from "@/shared/ui";

export function AgendaAccessDenied({ error }: Readonly<{ error: unknown }>) {
  return (
    <div>
      <LuxPageHeader title="Agenda" />
      <AccessDeniedNotice
        error={error}
        message="Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele."
      />
    </div>
  );
}
