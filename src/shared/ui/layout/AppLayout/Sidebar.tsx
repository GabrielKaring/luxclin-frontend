"use client";

import { LogOut } from "lucide-react";
import { Separator } from "@/shared/ui/primitives/separator";
import { LuxAvatar } from "@/shared/ui/primitives/lux-avatar";
import { visibleNav, type NavFeatures } from "./nav-config";
import { NavLink } from "./NavLink";

interface SidebarUser {
  name: string;
  role: string;
  avatarSrc?: string;
}

interface SidebarProps {
  counts?: Record<string, number>;
  user?: SidebarUser;
  roles?: string[];
  features?: NavFeatures;
  onLogout?: () => void | Promise<void>;
}

export function Sidebar({ counts = {}, user, roles, features, onLogout }: Readonly<SidebarProps>) {
  const groups = visibleNav(roles, features);

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col overflow-hidden bg-neutral-100">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary-600 text-white font-bold text-base">
          L
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-neutral-800 leading-none">Luxclin</div>
          <div className="text-[10px] text-neutral-400 mt-0.5 truncate">Gestão de Clínicas</div>
        </div>
      </div>

      <Separator className="mx-4 w-auto" />

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="text-h3 px-3 mb-1">{group.label}</div>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.href}
                  item={item}
                  count={item.countKey ? counts[item.countKey] : undefined}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <Separator className="mx-4 w-auto" />

      {/* User footer */}
      {user && (
        <div className="flex items-center gap-2.5 px-4 py-3">
          <LuxAvatar name={user.name} src={user.avatarSrc} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-neutral-800 truncate">{user.name}</div>
            <div className="text-[10px] text-neutral-400 truncate">{user.role}</div>
          </div>
          {onLogout && (
            <button
              type="button"
              // Chamada sem argumento de propósito: `onLogout` pode ser uma server action,
              // e o evento de clique do React não é serializável para o servidor.
              onClick={() => void onLogout()}
              className="shrink-0 rounded p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-600 transition-colors"
              aria-label="Sair"
            >
              <LogOut className="size-3.5" />
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
