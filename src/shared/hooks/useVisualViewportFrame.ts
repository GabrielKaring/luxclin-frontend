"use client";

import { useCallback, useSyncExternalStore } from "react";

export interface ViewportFrame {
  top: number;
  height: number;
}

function listen(onChange: () => void): () => void {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);

  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

function snapshot(): string {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale !== 1 || viewport.height >= window.innerHeight) return "";

  return `${viewport.offsetTop}:${viewport.height}`;
}

function serverSnapshot(): string {
  return "";
}

function ignore(): void {}

export function useVisualViewportFrame(active = true): ViewportFrame | undefined {
  const subscribe = useCallback(
    (onChange: () => void) => (active ? listen(onChange) : ignore),
    [active],
  );
  const frame = useSyncExternalStore(subscribe, active ? snapshot : serverSnapshot, serverSnapshot);
  if (!frame) return undefined;

  const [top, height] = frame.split(":").map(Number);

  return { top, height };
}
