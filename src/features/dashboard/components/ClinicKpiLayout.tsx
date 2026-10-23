"use client";

import { useId } from "react";

export const KPI_MORE_GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

export const AGENDA_AND_CHART_GRID = "grid grid-cols-1 items-stretch gap-4 xl:grid-cols-[1.4fr_1fr]";

interface ClinicKpiTopProps {
  hero: React.ReactNode;
  children: React.ReactNode;
}

export function ClinicKpiTop({ hero, children }: Readonly<ClinicKpiTopProps>) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))]">
      <div className="grid sm:col-span-3 xl:col-span-1">{hero}</div>
      {children}
    </div>
  );
}

export function ClinicKpiMore({ children }: Readonly<{ children: React.ReactNode }>) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-3">
      <h2 id={titleId} className="text-h2">
        Outros indicadores
      </h2>
      <div className={KPI_MORE_GRID}>{children}</div>
    </section>
  );
}
