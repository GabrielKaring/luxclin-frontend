"use client";

import { Separator } from "@/shared/ui/primitives/separator";
import { LuxAvatar } from "@/shared/ui/primitives/lux-avatar";
import { MobileNav } from "./MobileNav";
import type { SidebarProps } from "./Sidebar";

interface TopBarProps extends SidebarProps {
  help?: React.ReactNode;
}

export function TopBar({ help, ...nav }: Readonly<TopBarProps>) {
  const { user } = nav;

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-neutral-200 bg-surface px-4 lg:px-7">
      <MobileNav {...nav} />
      <div className="ml-auto flex items-center gap-1">
        {help}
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
