import { AlertTriangle, X } from "lucide-react";
import { Button } from "./button";

interface LuxConflictBannerProps {
  title: string;
  message: string;
  onResolve?: () => void;
  onDismiss?: () => void;
}

export function LuxConflictBanner({ title, message, onResolve, onDismiss }: LuxConflictBannerProps) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-warning-border bg-warning-bg p-3 px-4">
      <AlertTriangle className="size-[18px] text-warning-border mt-0.5 shrink-0" />
      <div className="flex-1">
        <div className="text-sm font-semibold text-warning-fg">{title}</div>
        <div className="text-sm text-warning-fg/85 mt-0.5">{message}</div>
      </div>
      {onResolve && (
        <Button variant="outline" size="sm" onClick={onResolve}>Resolver</Button>
      )}
      {onDismiss && (
        <Button variant="ghost" size="icon" onClick={onDismiss} aria-label="Dispensar">
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  );
}
