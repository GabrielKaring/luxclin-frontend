"use client";

import { LogOut } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
import { LuxAvatar } from "@/shared/ui/primitives/lux-avatar";
import { LuxclinMark, LuxclinWordmark } from "@/shared/ui/components/LuxclinLogo";
import { visibleNav, type NavFeatures } from "./nav-config";
import { NavLink } from "./NavLink";

interface SidebarUser {
  name: string;
  role: string;
  avatarSrc?: string;
}

export interface SidebarProps {
  counts?: Record<string, number>;
  user?: SidebarUser;
  permissions?: readonly string[];
  features?: NavFeatures;
  onLogout?: () => void | Promise<void>;
}

interface SidebarContentProps extends SidebarProps {
  onNavigate?: () => void;
}

export function SidebarContent({
  counts = {},
  user,
  permissions,
  features,
  onLogout,
  onNavigate,
}: Readonly<SidebarContentProps>) {
  const groups = visibleNav(permissions, features);

  return (
    <>
      <div className="flex items-center gap-2.5 px-2 pb-6">
        <LuxclinMark size="md" />
        <div className="min-w-0">
          <LuxclinWordmark size="sm" />
          <div className="text-caption mt-0.5 truncate">Gestão de Clínicas</div>
        </div>
      </div>

      <nav className="-mx-2.5 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-2.5">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="text-h3 px-2.5 pb-2">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  count={item.countKey ? counts[item.countKey] : undefined}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {user && (
        <div className="mt-3 flex items-center gap-2.5 border-t border-neutral-200 px-2 pt-3">
          <LuxAvatar name={user.name} src={user.avatarSrc} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-neutral-800 truncate">{user.name}</div>
            <div className="text-caption truncate">{user.role}</div>
          </div>
          {onLogout && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => void onLogout()}
              className="size-7 shrink-0 text-neutral-600 hover:bg-neutral-200 [&_svg]:size-3.5"
              aria-label="Sair"
            >
              <LogOut />
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export function Sidebar(props: Readonly<SidebarProps>) {
  return (
    <aside className="hidden h-dvh w-60 shrink-0 flex-col overflow-hidden border-r border-neutral-200 bg-neutral-100 px-4 py-5 lg:flex">
      <SidebarContent {...props} />
    </aside>
  );
}
