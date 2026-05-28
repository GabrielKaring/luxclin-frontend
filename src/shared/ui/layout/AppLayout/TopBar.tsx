"use client";

import { Search, HelpCircle, Bell } from "lucide-react";
import { Input } from "@/shared/ui/primitives/input";
import { Separator } from "@/shared/ui/primitives/separator";
import { LuxAvatar } from "@/shared/ui/primitives/lux-avatar";

interface TopBarUser {
  name: string;
  avatarSrc?: string;
}

interface TopBarProps {
  user?: TopBarUser;
}

export function TopBar({ user }: TopBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-neutral-200 bg-white px-6">
      <div className="relative max-w-[440px] flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-neutral-400 pointer-events-none" />
        <Input
          placeholder="Buscar pacientes, agendamentos..."
          className="pl-8 h-8 text-sm bg-neutral-50 border-neutral-200"
        />
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          aria-label="Ajuda"
          className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors"
        >
          <HelpCircle className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Notificações"
          className="flex size-8 items-center justify-center rounded-md text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 transition-colors"
        >
          <Bell className="size-4" />
        </button>

        {user && (
          <>
            <Separator orientation="vertical" className="mx-1 h-5" />
            <LuxAvatar name={user.name} src={user.avatarSrc} size="sm" />
          </>
        )}
      </div>
    </header>
  );
}
