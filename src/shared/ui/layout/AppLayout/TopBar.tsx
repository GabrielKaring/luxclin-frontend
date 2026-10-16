"use client";

import { Bell } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
import { Separator } from "@/shared/ui/primitives/separator";
import { LuxAvatar } from "@/shared/ui/primitives/lux-avatar";

interface TopBarUser {
  name: string;
  avatarSrc?: string;
}

interface TopBarProps {
  user?: TopBarUser;
  help?: React.ReactNode;
  menu?: React.ReactNode;
}

export function TopBar({ user, help, menu }: Readonly<TopBarProps>) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-neutral-200 bg-white px-4 lg:px-7">
      {menu}
      <div className="ml-auto flex items-center gap-1">
        {help}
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
