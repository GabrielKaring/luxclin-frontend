"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";
import type { NavItem } from "./nav-config";

interface NavLinkProps {
  item: NavItem;
  count?: number;
}

export function NavLink({ item, count }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === item.href || pathname.startsWith(item.href + "/");
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      className={cn(
        "relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
        "text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-800",
        active && "bg-primary-50 text-primary-800 font-semibold hover:bg-primary-50",
      )}
    >
      {active && (
        <span className="absolute -left-3 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-primary-600" />
      )}
      <Icon className="size-4 shrink-0" />
      <span className="flex-1 truncate">{item.label}</span>
      {count != null && count > 0 && (
        <span
          className={cn(
            "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
            active ? "bg-primary-100 text-primary-800" : "bg-neutral-200 text-neutral-600",
          )}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
