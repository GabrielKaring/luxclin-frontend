import { AlertTriangle } from "lucide-react";
import { LuxEmptyState } from "./lux-empty-state";

interface LuxLoadFailedProps {
  title?: string;
  message?: string;
  action?: React.ReactNode;
}

export function LuxLoadFailed({
  title = "Não foi possível carregar",
  message = "O servidor não respondeu. Verifique a conexão e tente de novo.",
  action,
}: Readonly<LuxLoadFailedProps>) {
  return (
    <LuxEmptyState
      icon={<AlertTriangle className="size-6" />}
      title={title}
      message={message}
      action={action}
    />
  );
}
