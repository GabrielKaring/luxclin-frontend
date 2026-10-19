"use client";

import { useEffect, useRef } from "react";

let startedInThisSession = false;
let pendingSessionEnd: number | undefined;

export function useAutoStartSetupTour(enabled: boolean, start: () => void) {
  const latestStart = useRef(start);

  useEffect(() => {
    latestStart.current = start;
  });

  useEffect(() => {
    window.clearTimeout(pendingSessionEnd);

    return () => {
      pendingSessionEnd = window.setTimeout(() => {
        startedInThisSession = false;
      });
    };
  }, []);

  useEffect(() => {
    if (!enabled || startedInThisSession) return;

    const timer = window.setTimeout(() => {
      startedInThisSession = true;
      latestStart.current();
    });

    return () => window.clearTimeout(timer);
  }, [enabled]);
}
