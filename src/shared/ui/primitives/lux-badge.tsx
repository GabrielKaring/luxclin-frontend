import { cn } from "@/shared/lib/utils";

const variants = {
  primary: "bg-primary-50 text-primary-800",
  success: "bg-success-bg text-success-fg",
  warning: "bg-warning-bg text-warning-fg",
  danger:  "bg-danger-bg text-danger-fg",
  info:    "bg-info-bg text-info-fg",
  neutral: "bg-neutral-100 text-neutral-600",
} as const;

const dotColors = {
  primary: "bg-primary-600",
  success: "bg-success-border",
  warning: "bg-warning-border",
  danger:  "bg-danger-border",
  info:    "bg-info-border",
  neutral: "bg-neutral-400",
} as const;

export type LuxBadgeVariant = keyof typeof variants;

interface LuxBadgeProps {
  variant?: LuxBadgeVariant;
  dot?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function LuxBadge({ variant = "neutral", dot, icon, children, className }: Readonly<LuxBadgeProps>) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill px-2 py-0.5 text-xs font-medium",
        variants[variant],
        className,
      )}
    >
      {dot && <span className={cn("size-1.5 rounded-full", dotColors[variant])} />}
      {icon}
      {children}
    </span>
  );
}
