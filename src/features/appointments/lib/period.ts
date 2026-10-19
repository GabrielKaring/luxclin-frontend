import { shiftCalendarDate, weekDays } from "@/shared/lib/datetime";
import { fullDate, monthLabel, weekLabel } from "./labels";

export type AgendaRange = "day" | "week" | "month";

export interface AgendaPeriod {
  days: string[];
  first: string;
  last: string;
  label: string;
}

function firstOfMonth(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

function lastOfMonth(date: string): string {
  const [year, month] = date.split("-").map(Number);
  const day = new Date(year, month, 0).getDate();

  return `${date.slice(0, 7)}-${String(day).padStart(2, "0")}`;
}

function monthDays(date: string): string[] {
  const last = lastOfMonth(date);
  const grid = weekDays(firstOfMonth(date), 42);
  const lastWeekStart = grid.findIndex((day) => day > last);
  const weeks = Math.ceil((lastWeekStart === -1 ? 42 : lastWeekStart) / 7);

  return grid.slice(0, weeks * 7);
}

export function agendaPeriod(range: AgendaRange, date: string): AgendaPeriod {
  if (range === "day") return { days: [date], first: date, last: date, label: fullDate(date) };

  const days = range === "week" ? weekDays(date) : monthDays(date);
  const label = range === "week" ? weekLabel(days) : monthLabel(date);

  return { days, first: days[0], last: days.at(-1) ?? days[0], label };
}

export function shiftPeriod(range: AgendaRange, date: string, direction: 1 | -1): string {
  if (range === "day") return shiftCalendarDate(date, direction);
  if (range === "week") return shiftCalendarDate(date, 7 * direction);

  const [year, month] = date.split("-").map(Number);
  const target = new Date(year, month - 1 + direction, 1);

  return `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-01`;
}
