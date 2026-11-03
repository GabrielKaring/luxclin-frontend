"use client";

import { useId } from "react";
import type { ImportProgress } from "../lib/clientImport";

const STAGE_VERBS = {
  analyzing: "Analisando",
  importing: "Importando",
} as const;

const lineCount = new Intl.NumberFormat("pt-BR");

interface ImportProgressBarProps {
  stage: keyof typeof STAGE_VERBS;
  progress: ImportProgress;
}

export function ImportProgressBar({ stage, progress }: Readonly<ImportProgressBarProps>) {
  const labelId = useId();
  const total = Math.max(progress.total, 0);
  const processed = Math.min(Math.max(progress.processed, 0), total);
  const percent = total === 0 ? 0 : (processed / total) * 100;

  return (
    <div className="space-y-2">
      <p id={labelId} className="text-body-sm text-neutral-800">
        {`${STAGE_VERBS[stage]} ${lineCount.format(processed)} de ${lineCount.format(total)} linhas`}
      </p>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={processed}
        className="h-2 w-full overflow-hidden rounded-full bg-neutral-200"
      >
        <div
          className="h-full rounded-full bg-primary-600 motion-safe:transition-[width] motion-safe:duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
