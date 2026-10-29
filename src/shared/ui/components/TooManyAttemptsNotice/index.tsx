import { Clock } from "lucide-react";
import { formatWait } from "@/shared/lib/throttle";

export function TooManyAttemptsNotice({ waitSeconds }: Readonly<{ waitSeconds: number }>) {
  const isWaiting = waitSeconds > 0;

  return (
    <div
      role="alert"
      className="text-body-sm flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-warning-fg"
    >
      <Clock className="mt-0.5 size-4 shrink-0" />
      <div className="space-y-1">
        <p>Muitas tentativas seguidas. Aguarde para tentar de novo.</p>
        {isWaiting && (
          <p aria-live="off">Você poderá tentar novamente em {formatWait(waitSeconds)}.</p>
        )}
        <p aria-live="polite">{isWaiting ? "" : "Você já pode tentar novamente."}</p>
      </div>
    </div>
  );
}
