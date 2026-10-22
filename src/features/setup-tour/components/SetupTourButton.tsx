"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { HelpCircle } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import { Button, type NavFeatures } from "@/shared/ui";
import { useAutoStartSetupTour } from "../hooks/useAutoStartSetupTour";
import { useCompleteSetupTour } from "../hooks/useCompleteSetupTour";
import { useSetupGuide } from "../hooks/useSetupGuide";
import { useSetupTour } from "../hooks/useSetupTour";
import { HELP_TARGET } from "../lib/steps";
import { SetupStepProgress } from "./SetupStepProgress";

interface SetupTourButtonProps {
  permissions?: readonly string[];
  features?: NavFeatures;
  tourCompletedAt: string | null;
}

export function SetupTourButton({ permissions, features, tourCompletedAt }: Readonly<SetupTourButtonProps>) {
  const completeTour = useCompleteSetupTour();
  const tourPending = tourCompletedAt === null && !completeTour.isSuccess;
  const { start, slot, highlighted, refresh } = useSetupTour(permissions, features, () => {
    if (tourPending && !completeTour.isPending) completeTour.mutate();
  });
  useAutoStartSetupTour(tourPending, start);
  const guide = useSetupGuide();
  const setupPending = guide.data?.completed_at === null;

  useEffect(() => {
    if (highlighted) refresh();
  }, [highlighted, refresh, guide.status, guide.isFetching, guide.dataUpdatedAt]);

  return (
    <>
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
      {slot && createPortal(<SetupStepProgress setupKey={slot.setupKey} tourKeys={slot.tourKeys} guide={guide} />, slot.element)}
    </>
  );
}
