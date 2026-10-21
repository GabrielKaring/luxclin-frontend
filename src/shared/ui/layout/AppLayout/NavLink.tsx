"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";
import type { NavItem } from "./nav-config";

interface NavLinkProps {
  item: NavItem;
  count?: number;
  onNavigate?: () => void;
}

export function NavLink({ item, count, onNavigate }: Readonly<NavLinkProps>) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(item.href + "/");
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      data-tour={item.href}
      onClick={onNavigate}
      className={cn(
        "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors pointer-coarse:min-h-11",
        "text-neutral-600 hover:bg-neutral-200 hover:text-neutral-800",
        active && "bg-primary-50 text-primary-800 font-semibold hover:bg-primary-50",
      )}
    >
      {active && (
        <span className="absolute -left-2.5 top-2 bottom-2 w-0.75 rounded-r bg-primary-600" />
      )}
      <Icon className="size-4.5 shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {count != null && count > 0 && (
        <span
          className={cn(
            "ml-auto rounded-full px-1.5 py-0.5 text-caption font-semibold leading-none",
            active ? "bg-primary-100 text-primary-800" : "bg-neutral-200 text-neutral-600",
          )}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
