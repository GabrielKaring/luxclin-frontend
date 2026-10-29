"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { driver, type Driver, type DriveStep, type PopoverDOM } from "driver.js";
import type { NavFeatures } from "@/shared/ui";
import type { SetupStepKey } from "../lib/setupGuide";
import { HELP_TARGET, MENU_TARGET, tourSteps, type TourStep } from "../lib/steps";

interface ProgressSlot {
  element: HTMLElement;
  setupKey: SetupStepKey;
  tourKeys: SetupStepKey[];
}

function isRendered(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).display === "none") return false;
  }
  return true;
}

function renderedTarget(target: string): Element | undefined {
  return Array.from(document.querySelectorAll(`[data-tour="${target}"]`)).find(isRendered);
}

function stepElement(target: string): () => Element {
  if (target === HELP_TARGET) return () => renderedTarget(target) as Element;

  return () => (renderedTarget(target) ?? renderedTarget(MENU_TARGET)) as Element;
}

function toDriveStep(step: TourStep, index: number): DriveStep {
  return {
    element: stepElement(step.target),
    popover: {
      title: step.title,
      description: step.description,
      showButtons: index === 0 ? ["next", "close"] : ["previous", "next", "close"],
    },
  };
}

function mountSlot(popover: PopoverDOM): HTMLElement {
  const element = document.createElement("div");
  popover.description.after(element);
  return element;
}

export function useSetupTour(
  permissions: readonly string[] | undefined,
  features: NavFeatures | undefined,
  onComplete: () => void,
) {
  const tour = useRef<Driver | null>(null);
  const latestOnComplete = useRef(onComplete);
  const [slot, setSlot] = useState<ProgressSlot | null>(null);
  const [highlighted, setHighlighted] = useState(false);

  useEffect(() => {
    latestOnComplete.current = onComplete;
  });

  useEffect(() => () => tour.current?.destroy(), []);

  const start = useCallback(() => {
    const steps = tourSteps(permissions, features);
    const tourKeys = steps.flatMap((step) => (step.setupKey ? [step.setupKey] : []));

    tour.current?.destroy();
    setSlot(null);
    setHighlighted(false);
    tour.current = driver({
      steps: steps.map((step, index) => toDriveStep(step, index)),
      popoverClass: "lux-tour",
      showProgress: true,
      progressText: "{{current}} de {{total}}",
      prevBtnText: "Voltar",
      nextBtnText: "Prosseguir",
      doneBtnText: "Concluir",
      onPopoverRender: (popover, { state }) => {
        popover.closeButton.setAttribute("aria-label", "Fechar");
        const setupKey = state.activeIndex === undefined ? undefined : steps[state.activeIndex]?.setupKey;
        setSlot(setupKey ? { element: mountSlot(popover), setupKey, tourKeys } : null);
      },
      onNextClick: (_element, _step, { driver: active }) => {
        if (!active.isLastStep()) {
          active.moveNext();
          return;
        }
        latestOnComplete.current();
        active.destroy();
      },
      onHighlightStarted: () => setHighlighted(false),
      onHighlighted: () => setHighlighted(true),
      onDestroyed: () => {
        setSlot(null);
        setHighlighted(false);
      },
    });
    tour.current.drive();
  }, [permissions, features]);

  const refresh = useCallback(() => tour.current?.refresh(), []);

  return { start, slot, highlighted, refresh };
}
