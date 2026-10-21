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

type LuxDrawerFooterProps =
  | { footerGrid?: false; footerLeading?: React.ReactNode }
  | { footerGrid: true; footerLeading?: never };

type LuxDrawerProps = LuxDrawerFooterProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
};

export function LuxDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  footer,
  footerLeading,
  footerGrid,
  className,
}: Readonly<LuxDrawerProps>) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        onEscapeKeyDown={(event) => {
          if (event.target instanceof Element && event.target.closest("[data-dismissable-panel]")) {
            event.preventDefault();
          }
        }}
        className={cn(
          "w-full max-w-full sm:w-[30vw] sm:min-w-[340px] sm:max-w-[600px]",
          "flex flex-col gap-0 p-0",
          footerGrid && "sm:min-w-[440px]",
          className,
        )}
      >
        <SheetHeader className="border-b border-neutral-100 p-5 pb-3 space-y-0.5">
          <SheetTitle className="text-body font-semibold">
            {title}
          </SheetTitle>
          {subtitle && (
            <SheetDescription className="text-caption">
              {subtitle}
            </SheetDescription>
          )}
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-3.5">
          {children}
        </div>

        {footerGrid && footer && (
          <SheetFooter className="border-t border-neutral-100 bg-neutral-50 p-3 px-5 flex-row flex-wrap items-center justify-end gap-2 [&>*]:flex-1 sm:grid sm:grid-cols-2 sm:space-x-0 sm:[&>*]:w-full sm:[&>*]:px-3 sm:[&_svg]:hidden sm:[&>*:last-child:nth-child(odd)]:col-span-2">
            {footer}
          </SheetFooter>
        )}

        {!footerGrid && (footer || footerLeading) && (
          <SheetFooter className="border-t border-neutral-100 bg-neutral-50 p-3 px-5 flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            {footerLeading && <div className="flex flex-wrap items-center gap-2">{footerLeading}</div>}
            <div className="flex flex-auto flex-wrap items-center justify-end gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">
              {footer}
            </div>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}
