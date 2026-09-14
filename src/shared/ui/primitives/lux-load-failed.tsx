import { AlertTriangle } from "lucide-react";
import { Button } from "./button";
import { LuxEmptyState } from "./lux-empty-state";

interface LuxRetryButtonProps {
  onRetry: () => void;
  isFetching?: boolean;
}

export function LuxRetryButton({ onRetry, isFetching }: Readonly<LuxRetryButtonProps>) {
  return (
    <Button variant="outline" disabled={isFetching} onClick={() => onRetry()}>
      {isFetching ? "Carregando..." : "Tentar de novo"}
    </Button>
  );
}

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
