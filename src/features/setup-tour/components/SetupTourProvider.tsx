"use client";

import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { can } from "@/shared/lib/can";
import type { NavFeatures } from "@/shared/ui";
import { useAutoStartSetupTour } from "../hooks/useAutoStartSetupTour";
import { useCompleteSetupTour } from "../hooks/useCompleteSetupTour";
import { useSetupGuide } from "../hooks/useSetupGuide";
import { useSetupTour } from "../hooks/useSetupTour";
import { SetupStepProgress } from "./SetupStepProgress";

interface SetupTourLauncher {
  start: () => void;
  helpVisible: boolean;
  setupPending: boolean;
}

const SetupTourContext = createContext<SetupTourLauncher | null>(null);

interface SetupTourProviderProps {
  permissions?: readonly string[];
  features?: NavFeatures;
  tourCompletedAt: string | null;
  children: React.ReactNode;
}

export function SetupTourProvider({ permissions, features, tourCompletedAt, children }: Readonly<SetupTourProviderProps>) {
  const completeTour = useCompleteSetupTour();
  const tourPending = tourCompletedAt === null && !completeTour.isSuccess;
  const { start, slot, highlighted, refresh } = useSetupTour(permissions, features, () => {
    if (tourPending && !completeTour.isPending) completeTour.mutate();
  });
  useAutoStartSetupTour(tourPending, start);
  const viewsClinic = can(permissions, "settings.view-clinic");
  const guide = useSetupGuide(viewsClinic);
  const setupPending = guide.data?.completed_at === null;
  const { refetch: refetchGuide } = guide;
  const pathname = usePathname();
  const visitedPath = useRef(pathname);

  useEffect(() => {
    if (visitedPath.current === pathname) return;
    visitedPath.current = pathname;
    if (setupPending) void refetchGuide();
  }, [pathname, setupPending, refetchGuide]);

  const helpVisible = tourPending || setupPending || (viewsClinic && guide.isError);
  const launcher = useMemo(() => ({ start, helpVisible, setupPending }), [start, helpVisible, setupPending]);

  useEffect(() => {
    if (highlighted) refresh();
  }, [highlighted, refresh, guide.status, guide.isFetching, guide.dataUpdatedAt]);

  return (
    <SetupTourContext.Provider value={launcher}>
      {children}
      {slot &&
        createPortal(<SetupStepProgress setupKey={slot.setupKey} tourKeys={slot.tourKeys} guide={guide} />, slot.element)}
    </SetupTourContext.Provider>
  );
}

export function useSetupTourLauncher(): SetupTourLauncher {
  const launcher = useContext(SetupTourContext);
  if (!launcher) throw new Error("useSetupTourLauncher precisa estar dentro de SetupTourProvider.");

  return launcher;
}
