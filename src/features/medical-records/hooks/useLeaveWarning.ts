"use client";

import { useEffect } from "react";

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = "";
}

export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;

    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [active]);
}
