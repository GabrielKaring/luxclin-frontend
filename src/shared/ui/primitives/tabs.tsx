"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/shared/lib/utils";

type TabsVariant = "pill" | "underline";

const TabsVariantContext = React.createContext<TabsVariant>("underline");

export const PILL_LIST =
  "inline-flex items-center justify-center gap-1 rounded-control bg-surface-sunken p-1";

export const PILL_ITEM =
  "rounded-sm px-3.5 py-1.5 pointer-coarse:min-h-11 data-[state=active]:bg-surface data-[state=active]:text-neutral-800 data-[state=active]:shadow-card";

const LIST_VARIANTS: Record<TabsVariant, string> = {
  pill: PILL_LIST,
  underline:
    "flex items-center gap-0.5 overflow-x-auto shadow-[inset_0_-1px_0_var(--color-neutral-200)]",
};

const TRIGGER_VARIANTS: Record<TabsVariant, string> = {
  pill: PILL_ITEM,
  underline:
    "shrink-0 border-b-2 border-transparent px-3.5 py-2.5 pointer-coarse:min-h-11 focus-visible:ring-inset focus-visible:ring-offset-0 data-[state=active]:border-primary-600 data-[state=active]:font-semibold data-[state=active]:hover:text-primary-600 data-[state=active]:text-primary-600",
};

function Tabs({
  variant = "underline",
  ...props
}: Readonly<React.ComponentProps<typeof TabsPrimitive.Root> & { variant?: TabsVariant }>) {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsPrimitive.Root {...props} />
    </TabsVariantContext.Provider>
  );
}

const TabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext);

  return <TabsPrimitive.List ref={ref} className={cn(LIST_VARIANTS[variant], className)} {...props} />;
});
TabsList.displayName = TabsPrimitive.List.displayName;

const TabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext);

  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap",
        "text-body-sm font-medium text-neutral-600 transition-[color,background-color,border-color,box-shadow] duration-(--dur-fast) hover:text-neutral-800",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        "disabled:pointer-events-none disabled:opacity-50",
        TRIGGER_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
});
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    data-slot="tabs-content"
    className={cn(
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
      className,
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent };
