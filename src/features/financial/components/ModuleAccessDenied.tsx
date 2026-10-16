import { LuxAccessDenied } from "@/shared/ui";

export function ModuleAccessDenied() {
  return (
    <LuxAccessDenied
      title="Você não tem acesso ao módulo financeiro"
      message="Fale com um administrador da clínica se precisar deste acesso."
    />
  );
}
