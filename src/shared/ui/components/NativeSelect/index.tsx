"use client";

import { forwardRef } from "react";
import { cn } from "@/shared/lib/utils";

export const NativeSelect = forwardRef<
  HTMLSelectElement,
  Readonly<React.ComponentPropsWithoutRef<"select">>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "flex h-10 w-full rounded-control border border-input bg-background px-3 py-2 text-body-sm pointer-coarse:text-base",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      "disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  >
    {children}
  </select>
));

NativeSelect.displayName = "NativeSelect";
