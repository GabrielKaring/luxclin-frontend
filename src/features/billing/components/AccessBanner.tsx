"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui";
import type { AccessBannerContent, AccessBannerTone } from "../lib/accessBanner";
import { PLANS_HREF, SUBSCRIPTION_HREF } from "../lib/routes";

const TONE_CLASSES: Record<AccessBannerTone, string> = {
  info: "border-info-border bg-info-bg text-info-fg",
  warning: "border-warning-border bg-warning-bg text-warning-fg",
  danger: "border-danger-border bg-danger-bg text-danger-fg",
};

function isBillingPath(pathname: string): boolean {
  return pathname === SUBSCRIPTION_HREF || pathname.startsWith(`${SUBSCRIPTION_HREF}/`);
}

interface AccessBannerProps {
  banner: AccessBannerContent | null;
}

export function AccessBanner({ banner }: Readonly<AccessBannerProps>) {
  const pathname = usePathname();
  const onPlans = pathname === PLANS_HREF;

  if (!banner || (isBillingPath(pathname) && !onPlans)) return null;

  const Icon = banner.tone === "info" ? Info : AlertTriangle;

  return (
    <div
      role="status"
      className={cn(
        "text-body-sm flex shrink-0 flex-wrap items-center gap-3 border-b px-7 py-2.5",
        TONE_CLASSES[banner.tone],
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <p className="flex-1">
        <span className="font-semibold">{banner.headline}.</span>{" "}
        {banner.details.join(" ")}
        {!onPlans && banner.contact && <> {banner.contact}</>}
      </p>
      {!onPlans && banner.action && (
        <Button asChild size="sm" variant="outline">
          <Link href={banner.action.href}>{banner.action.label}</Link>
        </Button>
      )}
    </div>
  );
}
