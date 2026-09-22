"use client";

import { cn } from "@/shared/lib/utils";

const tones = {
  primary: "bg-primary-600",
  success: "bg-success-border",
  warning: "bg-warning-border",
  danger: "bg-danger-border",
} as const;

export type LuxMeterTone = keyof typeof tones;

interface LuxMeterProps {
  label: string;
  value: number | null;
  tone?: LuxMeterTone;
  emptyLabel?: string;
  className?: string;
}

export function LuxMeter({
  label,
  value,
  tone = "primary",
  emptyLabel = "—",
  className,
}: Readonly<LuxMeterProps>) {
  const percent = value === null ? null : Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className={cn("space-y-1.5", className)}>
      <div className="flex items-center justify-between">
        <span className="text-caption">{label}</span>
        <span className="text-body-sm text-neutral-800">
          {percent === null ? emptyLabel : `${percent}%`}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuenow={percent ?? undefined}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-200"
      >
        <div
          className={cn("h-full rounded-full transition-all", tones[tone])}
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
    </div>
  );
}
