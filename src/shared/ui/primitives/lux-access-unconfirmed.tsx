import { ShieldQuestion } from "lucide-react";
import { LuxEmptyState } from "./lux-empty-state";

interface LuxAccessUnconfirmedProps {
  message?: string;
  action?: React.ReactNode;
}

export function LuxAccessUnconfirmed({
  message = "Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões. Tente novamente em alguns instantes ou fale com quem administra a clínica.",
  action,
}: Readonly<LuxAccessUnconfirmedProps>) {
  return (
    <LuxEmptyState
      icon={<ShieldQuestion className="size-6" />}
      title="Não conseguimos confirmar seu acesso"
      message={message}
      action={action}
    />
  );
}
