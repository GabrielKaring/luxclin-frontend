import { AlertTriangle, X } from "lucide-react";
import { Button } from "../../primitives/button";

interface LuxConflictBannerProps {
  title: string;
  message: string;
  resolveLabel?: string;
  onResolve?: () => void;
  onDismiss?: () => void;
}

export function LuxConflictBanner({
  title,
  message,
  resolveLabel = "Resolver",
  onResolve,
  onDismiss,
}: Readonly<LuxConflictBannerProps>) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-warning-border bg-warning-bg p-3 px-4">
      <AlertTriangle className="size-[18px] text-warning-border mt-0.5 shrink-0" />
      <div className="flex-1">
        <div className="text-sm font-semibold text-warning-fg">{title}</div>
        <div className="text-sm text-warning-fg/85 mt-0.5">{message}</div>
      </div>
      {onResolve && (
        <Button type="button" variant="outline" size="sm" onClick={onResolve}>
          {resolveLabel}
        </Button>
      )}
      {onDismiss && (
        <Button type="button" variant="ghost" size="icon" onClick={onDismiss} aria-label="Dispensar">
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
