"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { driver, type Driver, type DriveStep, type PopoverDOM } from "driver.js";
import { useMobileNav, type NavFeatures } from "@/shared/ui";
import { keepClearOfPopover } from "../lib/keepClearOfPopover";
import type { SetupStepKey } from "../lib/setupGuide";
import { HELP_TARGET, MENU_TARGET, tourSteps, type TourStep } from "../lib/steps";

interface ProgressSlot {
  element: HTMLElement;
  setupKey: SetupStepKey;
  tourKeys: SetupStepKey[];
}

const DRAWER_WAIT_MS = 1000;

function isRendered(element: Element): boolean {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if (getComputedStyle(node).display === "none") return false;
  }
  return true;
}

function renderedTargets(target: string): Element[] {
  return Array.from(document.querySelectorAll(`[data-tour="${target}"]`)).filter(isRendered);
}

function renderedTarget(target: string): Element | undefined {
  return renderedTargets(target)[0];
}

function needsDrawer(target: string): boolean {
  if (target === HELP_TARGET || !renderedTarget(MENU_TARGET)) return false;

  return renderedTargets(target).every((element) => element.closest('[role="dialog"]'));
}

function stepElement(target: string, drawerInUse: () => boolean): () => Element {
  if (target === HELP_TARGET) return () => renderedTarget(target) as Element;

  return () => (renderedTarget(target) ?? (drawerInUse() ? undefined : renderedTarget(MENU_TARGET))) as Element;
}

function toDriveStep(step: TourStep, index: number, drawerInUse?: () => boolean): DriveStep {
  const waitsForDrawer = drawerInUse !== undefined && step.target !== HELP_TARGET;

  return {
    element: stepElement(step.target, drawerInUse ?? (() => false)),
    waitForElement: waitsForDrawer ? DRAWER_WAIT_MS : undefined,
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
  const nav = useMobileNav();
  const latestNav = useRef(nav);
  const drawerInUse = useRef(false);
  const [slot, setSlot] = useState<ProgressSlot | null>(null);
  const [highlighted, setHighlighted] = useState(false);
  const drawerEntered = nav?.entered ?? false;

  useEffect(() => {
    latestOnComplete.current = onComplete;
    latestNav.current = nav;
  });

  const end = useCallback((active: Driver | null) => {
    active?.destroy();
    if (tour.current === active) tour.current = null;
    setSlot(null);
    setHighlighted(false);
    drawerInUse.current = false;
    latestNav.current?.guide(false);
  }, []);

  useEffect(() => () => end(tour.current), [end]);

  const refresh = useCallback(() => {
    const active = tour.current;
    if (!active) return;

    if (drawerInUse.current && latestNav.current?.entered) {
      keepClearOfPopover(active.getActiveElement(), active.getState("popover")?.wrapper);
    }
    active.refresh();
  }, []);

  useEffect(() => {
    if (drawerEntered && highlighted) refresh();
  }, [drawerEntered, highlighted, refresh]);

  const placeDrawer = useCallback((target: string) => {
    drawerInUse.current = latestNav.current !== null && needsDrawer(target);
    latestNav.current?.guide(drawerInUse.current);
  }, []);

  const start = useCallback(() => {
    const steps = tourSteps(permissions, features);
    const tourKeys = steps.flatMap((step) => (step.setupKey ? [step.setupKey] : []));
    const drawer = latestNav.current ? () => drawerInUse.current : undefined;
    const showStep = (active: Driver, index: number) => {
      placeDrawer(steps[index].target);
      active.moveTo(index);
    };

    end(tour.current);
    tour.current = driver({
      steps: steps.map((step, index) => toDriveStep(step, index, drawer)),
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
          showStep(active, (active.getActiveIndex() ?? 0) + 1);
          return;
        }
        latestOnComplete.current();
        end(active);
      },
      onPrevClick: (_element, _step, { driver: active }) => {
        showStep(active, (active.getActiveIndex() ?? 1) - 1);
      },
      onHighlightStarted: () => setHighlighted(false),
      onHighlighted: () => setHighlighted(true),
      onDestroyStarted: (_element, _step, { driver: active }) => end(active),
    });
    placeDrawer(steps[0].target);
    tour.current.drive();
  }, [permissions, features, placeDrawer, end]);

  return { start, slot, highlighted, refresh };
}
