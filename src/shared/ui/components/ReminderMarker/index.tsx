import { MailX } from "lucide-react";
import { LuxBadge } from "../../primitives/lux-badge";

interface LuxReminderMarkerProps {
  compact?: boolean;
}

export function LuxReminderMarker({ compact }: Readonly<LuxReminderMarkerProps>) {
  return (
    <LuxBadge variant="danger" className={compact ? "px-1" : undefined}>
      <MailX className="size-3 shrink-0" aria-hidden />
      <span className={compact ? "sr-only" : undefined}>Lembrete não enviado</span>
    </LuxBadge>
  );
}
