"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "../../primitives/sheet";
import { cn } from "@/shared/lib/utils";

interface LuxDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function LuxDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  footer,
  className,
}: Readonly<LuxDrawerProps>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className={cn(
          "w-[30vw] min-w-[340px] max-w-[600px] sm:max-w-[600px]",
          "flex flex-col gap-0 p-0",
          className,
        )}
      >
        <SheetHeader className="border-b border-neutral-100 p-5 pb-3 space-y-0.5">
          <SheetTitle className="text-[14.5px] font-semibold tracking-[-0.005em]">
            {title}
          </SheetTitle>
          {subtitle && (
            <SheetDescription className="text-[11.5px] leading-[1.4] text-neutral-600">
              {subtitle}
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3.5">
          {children}
        </div>

        {footer && (
          <SheetFooter className="border-t border-neutral-100 bg-neutral-50 p-3 px-5 flex-row flex-wrap justify-end gap-2">
            {footer}
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
