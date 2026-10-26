import { LuxAccessDenied } from "@/shared/ui";

export function RecordsAccessDenied() {
  return (
    <LuxAccessDenied message="Seu perfil não tem acesso ao prontuário dos pacientes. Fale com um administrador da clínica se precisar dele." />
  );
}
