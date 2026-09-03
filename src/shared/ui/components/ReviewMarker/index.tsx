import { RotateCcw } from "lucide-react";
import { LuxBadge } from "../../primitives/lux-badge";

interface LuxReviewMarkerProps {
  compact?: boolean;
}

export function LuxReviewMarker({ compact }: Readonly<LuxReviewMarkerProps>) {
  return (
    <LuxBadge variant="warning" className={compact ? "px-1" : undefined}>
      <RotateCcw className="size-3 shrink-0" aria-hidden />
      <span className={compact ? "sr-only" : undefined}>Em revisão</span>
    </LuxBadge>
  );
}
