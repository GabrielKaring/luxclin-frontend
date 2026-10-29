"use client";

import { HelpCircle } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui";
import { HELP_TARGET } from "../lib/steps";
import { useSetupTourLauncher } from "./SetupTourProvider";

export function SetupTourButton() {
  const { start, helpVisible, setupPending } = useSetupTourLauncher();

  if (!helpVisible) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size={setupPending ? "sm" : "icon"}
      className={cn(
        "h-8",
        setupPending ? "gap-2 bg-primary-50 px-3 text-primary-800 hover:bg-primary-100" : "w-8 text-neutral-600",
      )}
      aria-label={setupPending ? undefined : "Ajuda"}
      data-tour={HELP_TARGET}
      onClick={start}
    >
      <HelpCircle />
      {setupPending && (
        <>
          <span className="max-[375px]:sr-only">Configure sua clínica</span>
          <span aria-hidden className="size-2 shrink-0 rounded-full bg-primary-600" />
        </>
      )}
    </Button>
  );
}
