import type { NextProcedureRules, NextProcedureWindowStatus } from "@/shared/types/analytics";
import { formatSharePercent } from "./recommendation";

const LIFT_FORMAT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export const WINDOW_STATUS_LABEL: Readonly<Record<NextProcedureWindowStatus, string>> = {
  upcoming: "Em breve",
  open: "Janela aberta",
  overdue: "Atrasado",
};

export function formatConfidence(confidence: number): string {
  return formatSharePercent(confidence * 100);
}

export function formatLift(lift: number): string {
  return `Lift ${LIFT_FORMAT.format(lift)}`;
}

export function formatDayWindow(p25: number, median: number, p75: number): string {
  const from = Math.round(p25);
  const to = Math.round(p75);
  const range = from === to ? `${from} dias` : `${from} a ${to} dias`;

  return `Em ${range} (mediana de ${Math.round(median)} dias)`;
}

export function formatDaysSince(days: number): string {
  const rounded = Math.round(days);

  if (rounded <= 0) return "hoje";
  if (rounded === 1) return "há 1 dia";

  return `há ${rounded} dias`;
}

export function isInsufficientSample(
  result: Pick<NextProcedureRules, "low_confidence" | "cohort_size" | "rules">,
): boolean {
  return result.low_confidence || result.cohort_size === null || result.rules.length === 0;
}
