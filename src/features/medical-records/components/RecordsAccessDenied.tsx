import { AccessDeniedNotice } from "@/shared/ui";

export function RecordsAccessDenied({ error }: Readonly<{ error?: unknown }>) {
  return (
    <AccessDeniedNotice
      error={error}
      message="Seu perfil não tem acesso ao prontuário dos pacientes. Fale com um administrador da clínica se precisar dele."
    />
  );
}
