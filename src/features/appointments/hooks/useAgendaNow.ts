"use client";

import { useEffect, useMemo, useState } from "react";
import { agendaNow, type AgendaNow } from "../lib/now";

export const NOW_TICK_MS = 30_000;

export function useNow(
  intervalMs: number = NOW_TICK_MS,
  clock: () => number = Date.now,
  enabled = true,
): number | null {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    setNow(clock());
    const timer = setInterval(() => setNow(clock()), intervalMs);

    return () => {
      clearInterval(timer);
      setNow(null);
    };
  }, [intervalMs, clock, enabled]);

  return enabled ? now : null;
}

export function useAgendaNow(timeZone: string | undefined, enabled = true): AgendaNow | null {
  const now = useNow(NOW_TICK_MS, Date.now, enabled);

  return useMemo(() => (now === null ? null : agendaNow(now, timeZone)), [now, timeZone]);
}
