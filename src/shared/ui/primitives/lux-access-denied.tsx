import { Lock } from "lucide-react";
import { LuxEmptyState } from "./lux-empty-state";

interface LuxAccessDeniedProps {
  title?: string;
  message?: string;
  action?: React.ReactNode;
}

export function LuxAccessDenied({
  title = "Sem permissão de acesso",
  message = "Seu perfil não tem acesso a esta área. Fale com um administrador da clínica se precisar dele.",
  action,
}: Readonly<LuxAccessDeniedProps>) {
  return (
    <LuxEmptyState
      icon={<Lock className="size-6" />}
      title={title}
      message={message}
      action={action}
    />
  );
}
