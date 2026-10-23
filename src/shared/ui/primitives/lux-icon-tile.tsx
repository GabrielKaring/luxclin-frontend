import { cn } from "@/shared/lib/utils";

export type LuxIconTileTone = "blush" | "accent";

const TONES: Record<LuxIconTileTone, string> = {
  blush: "bg-blush text-primary-800",
  accent: "bg-accent-50 text-accent-800",
};

export type LuxIconTileSize = "md" | "lg";

const SIZES: Record<LuxIconTileSize, string> = {
  md: "size-10",
  lg: "size-12",
};

interface LuxIconTileProps {
  icon: React.ReactNode;
  tone?: LuxIconTileTone;
  size?: LuxIconTileSize;
  className?: string;
}

export function LuxIconTile({ icon, tone = "blush", size = "md", className }: Readonly<LuxIconTileProps>) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg [&_svg]:size-icon-lg [&_svg]:shrink-0",
        SIZES[size],
        TONES[tone],
        className,
      )}
    >
      {icon}
    </span>
  );
}
