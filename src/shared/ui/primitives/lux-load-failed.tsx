import { AlertTriangle } from "lucide-react";
import { Button } from "./button";
import { LuxEmptyState } from "./lux-empty-state";

interface LuxRetryButtonProps {
  onRetry: () => void;
  isFetching?: boolean;
  size?: "sm" | "default" | "lg";
}

export function LuxRetryButton({
  onRetry,
  isFetching,
  size = "default",
}: Readonly<LuxRetryButtonProps>) {
  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      disabled={isFetching}
      onClick={() => onRetry()}
    >
      {isFetching ? "Carregando…" : "Tentar novamente"}
    </Button>
  );
}

interface LuxRefreshFailedProps {
  failed: boolean;
  message: string;
  detail?: string;
  action?: React.ReactNode;
}

export function LuxRefreshFailed({
  failed,
  message,
  detail,
  action,
}: Readonly<LuxRefreshFailedProps>) {
  return (
    <div
      aria-live="polite"
      className={
        failed
          ? "flex flex-wrap items-center gap-3 rounded-lg bg-warning-bg p-3 text-body-sm text-warning-fg"
          : "sr-only"
      }
    >
      {failed && (
        <>
          <AlertTriangle className="size-4 shrink-0" />
          <p className="flex-1">{message}</p>
          {action}
          {detail && <p className="basis-full pl-7">{detail}</p>}
        </>
      )}
    </div>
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
