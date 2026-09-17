"use client";

import { HelpCircle, Bell } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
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
