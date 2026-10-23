import { cn } from "@/shared/lib/utils";

export type LuxIconTileTone = "blush" | "accent";

const TONES: Record<LuxIconTileTone, string> = {
  blush: "bg-blush text-primary-800",
  accent: "bg-accent-50 text-accent-800",
};

interface LuxIconTileProps {
  icon: React.ReactNode;
  tone?: LuxIconTileTone;
  className?: string;
}

export function LuxIconTile({ icon, tone = "blush", className }: Readonly<LuxIconTileProps>) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-10 shrink-0 items-center justify-center rounded-lg [&_svg]:size-icon-lg [&_svg]:shrink-0",
        TONES[tone],
        className,
      )}
    >
      {icon}
    </span>
  );
}
