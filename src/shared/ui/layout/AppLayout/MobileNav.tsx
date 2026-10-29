"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/shared/ui/primitives/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/primitives/sheet";
import { LuxclinMark } from "@/shared/ui/components/LuxclinLogo";
import { useMobileNav } from "./MobileNavProvider";
import { SidebarContent, type SidebarProps } from "./Sidebar";

export function MobileNav(props: Readonly<SidebarProps>) {
  const shared = useMobileNav();
  const [localOpen, setLocalOpen] = useState(false);
  const open = shared ? shared.open : localOpen;
  const setOpen = shared ? shared.setOpen : setLocalOpen;
  const guided = shared?.guided ?? false;

  const keepForTour = (event: Event) => {
    if (guided) event.preventDefault();
  };

  const markEntered = (event: React.AnimationEvent<HTMLDivElement>) => {
    if (open && event.target === event.currentTarget) shared?.enter();
  };

  return (
    <div className="flex items-center gap-2 lg:hidden">
      <Sheet open={open} onOpenChange={setOpen} modal={!guided}>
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
          onOpenAutoFocus={keepForTour}
          onInteractOutside={keepForTour}
          onEscapeKeyDown={keepForTour}
          onAnimationEnd={markEntered}
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SidebarContent {...props} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <LuxclinMark size="sm" />
    </div>
  );
}
