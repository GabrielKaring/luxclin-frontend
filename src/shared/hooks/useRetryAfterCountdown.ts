"use client";

import { useCallback, useEffect, useState } from "react";

export function useRetryAfterCountdown() {
  const [waitUntil, setWaitUntil] = useState<number | null>(null);
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    if (waitUntil === null) return;

    const deadline = waitUntil;

    function tick() {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

      setWaitSeconds(remaining);

      if (remaining === 0) setWaitUntil(null);
    }

    tick();

    const timer = window.setInterval(tick, 1000);

    return () => window.clearInterval(timer);
  }, [waitUntil]);

  const start = useCallback((seconds: number) => {
    setWaitSeconds(seconds);
    setWaitUntil(Date.now() + seconds * 1000);
  }, []);

  return { waitSeconds, isWaiting: waitSeconds > 0, start };
}
