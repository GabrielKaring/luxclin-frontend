"use client";

import { useEffect, useRef } from "react";
import { driver, type Driver, type DriveStep } from "driver.js";
import type { NavFeatures } from "@/shared/ui";
import { tourSteps, type TourStep } from "../lib/steps";

function toDriveStep(step: TourStep, index: number): DriveStep {
  return {
    element: `[data-tour="${step.target}"]`,
    popover: {
      title: step.title,
      description: step.description,
      showButtons: index === 0 ? ["next", "close"] : ["previous", "next", "close"],
    },
  };
}

export function useSetupTour(permissions: readonly string[] | undefined, features?: NavFeatures) {
  const tour = useRef<Driver | null>(null);

  useEffect(() => () => tour.current?.destroy(), []);

  function start() {
    tour.current?.destroy();
    tour.current = driver({
      steps: tourSteps(permissions, features).map(toDriveStep),
      popoverClass: "lux-tour",
      showProgress: true,
      progressText: "{{current}} de {{total}}",
      prevBtnText: "Voltar",
      nextBtnText: "Prosseguir",
      doneBtnText: "Concluir",
      onPopoverRender: (popover) => {
        popover.closeButton.setAttribute("aria-label", "Fechar");
      },
    });
    tour.current.drive();
  }

  return { start };
}
