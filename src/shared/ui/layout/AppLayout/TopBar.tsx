"use client";

import { Search, HelpCircle, Bell } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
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

export function TopBar({ user }: Readonly<TopBarProps>) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-neutral-200 bg-white px-7">
      <div className="relative max-w-[440px] flex-1">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-neutral-400 pointer-events-none" />
        <Input
          placeholder="Buscar pacientes, agendamentos..."
          className="pl-9 h-8 text-sm bg-neutral-50 border-neutral-200"
        />
      </div>

      <div className="ml-auto flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-neutral-600"
          aria-label="Ajuda"
        >
          <HelpCircle />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 text-neutral-600"
          aria-label="Notificações"
        >
          <Bell />
        </Button>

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
