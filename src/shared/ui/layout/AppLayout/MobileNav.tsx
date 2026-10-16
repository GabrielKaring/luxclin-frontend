"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/primitives/sheet";
import { LuxclinMark } from "@/shared/ui/components/LuxclinLogo";
import { SidebarContent, type SidebarProps } from "./Sidebar";

export function MobileNav(props: Readonly<SidebarProps>) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 lg:hidden">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 text-neutral-600"
            aria-label="Abrir menu"
            data-tour="menu"
          >
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          aria-describedby={undefined}
          className="flex w-72 flex-col gap-0 bg-neutral-100 px-4 py-5"
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarContent {...props} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <LuxclinMark size="sm" />
    </div>
  );
}
