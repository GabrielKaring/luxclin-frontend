"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";
import { PORTAL_NAV, type PortalNavItem } from "./nav-config";

function isActive(pathname: string, item: PortalNavItem): boolean {
  if (item.href === "/portal") return pathname === "/portal";

  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function PortalNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navegação do portal"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex border-t border-neutral-200 bg-surface",
        "pb-[env(safe-area-inset-bottom)]",
        "sm:static sm:mb-6 sm:gap-1 sm:rounded-md sm:border sm:border-neutral-200 sm:p-1 sm:pb-1"
      )}
    >
      {PORTAL_NAV.map((item) => {
        const active = isActive(pathname, item);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 transition-colors pointer-coarse:min-h-11",
              "text-caption leading-tight",
              "sm:flex-none sm:flex-row sm:gap-2 sm:rounded-md sm:px-3 sm:text-body-sm",
              active
                ? "text-primary-600 font-semibold sm:bg-primary-50 sm:text-primary-800"
                : "text-neutral-600 hover:text-neutral-800 sm:hover:bg-neutral-100"
            )}
          >
            <Icon className="size-5 shrink-0 sm:size-4" />
            <span className="w-full truncate text-center sm:w-auto">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
