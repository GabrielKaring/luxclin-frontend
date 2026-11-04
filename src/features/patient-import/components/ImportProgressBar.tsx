"use client";

import { useId } from "react";
import type { ImportProgress } from "../lib/clientImport";

const STAGE_VERBS = {
  analyzing: "Analisando",
  importing: "Importando",
} as const;

const STAGE_NOUNS: Record<keyof typeof STAGE_VERBS, string> = {
  analyzing: "Análise",
  importing: "Importação",
};

const ANNOUNCE_STEP_PERCENT = 10;

const lineCount = new Intl.NumberFormat("pt-BR");

interface ImportProgressBarProps {
  stage: keyof typeof STAGE_VERBS;
  progress: ImportProgress;
}

export function ImportProgressBar({ stage, progress }: Readonly<ImportProgressBarProps>) {
  const labelId = useId();
  const total = Math.max(progress.total, 0);
  const processed = Math.min(Math.max(progress.processed, 0), total);
  const ratio = total === 0 ? 0 : processed / total;
  const announcedPercent =
    Math.floor((ratio * 100) / ANNOUNCE_STEP_PERCENT) * ANNOUNCE_STEP_PERCENT;

  return (
    <div className="space-y-2">
      <p id={labelId} className="text-body-sm text-neutral-800">
        {`${STAGE_VERBS[stage]} ${lineCount.format(processed)} de ${lineCount.format(total)} linhas`}
      </p>
      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {`${STAGE_NOUNS[stage]} em ${announcedPercent}%`}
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
          className="h-full w-full origin-left bg-primary-600 motion-safe:transition-transform motion-safe:duration-300"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>
    </div>
  );
}
