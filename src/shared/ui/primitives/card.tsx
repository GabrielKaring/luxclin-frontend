import * as React from "react";
import { cn } from "@/shared/lib/utils";

export const CARD_FRAME = "rounded-card bg-surface shadow-card";

export const CARD_HERO = "rounded-panel shadow-raised";

export const CARD_CLICKABLE =
  "cursor-pointer transition-shadow duration-(--dur-fast) hover:shadow-raised focus-within:shadow-raised";

export type CardVariant = { hero?: false; clickable?: boolean } | { hero: true; clickable?: never };

type CardProps = React.HTMLAttributes<HTMLDivElement> & CardVariant;

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, hero = false, clickable = false, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(CARD_FRAME, hero && CARD_HERO, clickable && CARD_CLICKABLE, className)}
      {...props}
    />
  ),
);
Card.displayName = "Card";

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "text-2xl font-semibold leading-none tracking-tight",
      className
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
