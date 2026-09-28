import { todayDate } from "./datetime";

export function toPeriod(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function currentPeriod(reference = new Date()): string {
  return toPeriod(reference.getFullYear(), reference.getMonth() + 1);
}

export function currentPeriodAt(timeZone?: string): string {
  return todayDate(timeZone).slice(0, 7);
}

export function isClosedPeriod(period: string, timeZone?: string): boolean {
  return period < currentPeriodAt(timeZone);
}

export function parsePeriod(period: string): { year: number; month: number } {
  const [year, month] = period.split("-").map(Number);
  return { year, month };
}

export function shiftPeriod(period: string, months: number): string {
  const { year, month } = parsePeriod(period);
  const absolute = year * 12 + (month - 1) + months;
  return toPeriod(Math.floor(absolute / 12), (absolute % 12) + 1);
}

export function formatPeriod(period: string): string {
  const { year, month } = parsePeriod(period);
  return new Date(year, month - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

export function monthName(month: number): string {
  return new Date(2000, month - 1, 1).toLocaleDateString("pt-BR", { month: "long" });
}
