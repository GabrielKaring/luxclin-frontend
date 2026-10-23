import type { Appointment } from "@/shared/types/appointment";
import type { ClinicBusinessHour } from "@/shared/types/clinic";
import { instantAt, shiftCalendarDate, weekdayOf } from "@/shared/lib/datetime";
import { agendaHours } from "./hours";

const MINUTE_IN_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const LAST_RENDERABLE_HOUR = 23;
const SHORT_BLOCK_MINUTES = 45;

const MIN_BLOCK_MINUTES = 30;

export interface DaySegment {
  appointment: Appointment;
  start: number;
  end: number;
  continued: boolean;
}

export interface AgendaWindow {
  start: number;
  end: number;
}

export interface PlacedAppointment {
  appointment: Appointment;
  top: number;
  height: number;
  lane: number;
  lanes: number;
  continued: boolean;
}

export interface TimelineColumn {
  key: string;
  day: string;
  appointments: readonly Appointment[];
}

export interface ColumnLayout {
  byRow: ReadonlyMap<number, PlacedAppointment[]>;
  blockedRows: ReadonlySet<number>;
  sharedRows: ReadonlySet<number>;
}

export type SlotBlocking = "covered" | "start";

export interface TimelineOptions {
  blocking: SlotBlocking;
}

export interface AgendaTimeline {
  hours: number[];
  columns: ReadonlyMap<string, ColumnLayout>;
}

export type BlockDensity = "compact" | "short" | "full";

function endInstant(appointment: Appointment, start: number): number {
  const endsAt = appointment.ends_at ? Date.parse(appointment.ends_at) : Number.NaN;

  if (endsAt > start) return endsAt;

  return appointment.duration_minutes > 0 ? start + appointment.duration_minutes * MINUTE_IN_MS : start;
}

function daySegments(
  appointments: readonly Appointment[],
  day: string,
  timeZone?: string,
): DaySegment[] {
  const dayStart = Date.parse(instantAt(day, "00:00", timeZone));
  const dayEnd = Date.parse(instantAt(shiftCalendarDate(day, 1), "00:00", timeZone));
  const dayLength = (dayEnd - dayStart) / MINUTE_IN_MS;
  const segments: DaySegment[] = [];

  for (const appointment of appointments) {
    const start = Date.parse(appointment.scheduled_at);

    if (Number.isNaN(start)) continue;

    const end = endInstant(appointment, start);
    const touchesDay = start < dayEnd && (start >= dayStart || end > dayStart);

    if (!touchesDay) continue;

    segments.push({
      appointment,
      start: Math.max(0, (start - dayStart) / MINUTE_IN_MS),
      end: Math.min(dayLength, (end - dayStart) / MINUTE_IN_MS),
      continued: start < dayStart,
    });
  }

  return segments;
}

export function occupiedHours(segments: readonly DaySegment[]): number[] {
  return segments.flatMap(({ start, end }) => [
    Math.floor(start / MINUTES_PER_HOUR),
    Math.min(
      LAST_RENDERABLE_HOUR,
      Math.floor((Math.max(end, start + MIN_BLOCK_MINUTES) - 1) / MINUTES_PER_HOUR),
    ),
  ]);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function placeSegments(
  segments: readonly DaySegment[],
  window: AgendaWindow,
): PlacedAppointment[] {
  const length = window.end - window.start;

  const items = segments
    .map(({ appointment, start, end, continued }) => {
      const top = clamp(start - window.start, 0, length);
      const bottom = clamp(end - window.start, 0, length);
      const height = Math.min(Math.max(bottom - top, MIN_BLOCK_MINUTES), length);

      return { appointment, top: Math.min(top, length - height), height, continued };
    })
    .sort((a, b) => a.top - b.top || b.height - a.height);

  const placed: PlacedAppointment[] = [];
  let cluster: Omit<PlacedAppointment, "lanes">[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;

  const closeCluster = () => {
    for (const item of cluster) placed.push({ ...item, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };

  for (const item of items) {
    if (item.top >= clusterEnd) closeCluster();

    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= item.top);
    if (lane === -1) lane = laneEnds.length;

    laneEnds[lane] = item.top + item.height;
    clusterEnd = cluster.length === 0 ? laneEnds[lane] : Math.max(clusterEnd, laneEnds[lane]);
    cluster.push({ ...item, lane });
  }

  closeCluster();

  return placed;
}

function columnLayout(placed: readonly PlacedAppointment[], blocking: SlotBlocking): ColumnLayout {
  const byRow = new Map<number, PlacedAppointment[]>();
  const blockedRows = new Set<number>();
  const spannedRows = new Set<number>();

  for (const item of placed) {
    const row = Math.floor(item.top / MINUTES_PER_HOUR);
    const lastRow = Math.ceil((item.top + item.height) / MINUTES_PER_HOUR) - 1;

    byRow.set(row, [...(byRow.get(row) ?? []), item]);
    for (let spanned = row; spanned <= lastRow; spanned += 1) spannedRows.add(spanned);

    if (item.appointment.status === "cancelled") continue;
    if (blocking === "start" && item.continued) continue;

    const lastBlocked = blocking === "start" ? row : lastRow;
    for (let blocked = row; blocked <= lastBlocked; blocked += 1) blockedRows.add(blocked);
  }

  const sharedRows = new Set([...spannedRows].filter((row) => !blockedRows.has(row)));

  return { byRow, blockedRows, sharedRows };
}

export function agendaTimeline(
  columns: readonly TimelineColumn[],
  businessHours: ClinicBusinessHour[] | undefined,
  timeZone: string | undefined,
  { blocking }: TimelineOptions,
): AgendaTimeline {
  const segments = columns.map((column) => daySegments(column.appointments, column.day, timeZone));
  const weekdays = [...new Set(columns.map((column) => weekdayOf(column.day)))];
  const hours = agendaHours(businessHours, weekdays, segments.flatMap(occupiedHours));
  const firstHour = hours[0];
  const lastHour = hours.at(-1) ?? firstHour;
  const window = {
    start: firstHour * MINUTES_PER_HOUR,
    end: (lastHour + 1) * MINUTES_PER_HOUR,
  };

  return {
    hours,
    columns: new Map(
      columns.map((column, index) => [
        column.key,
        columnLayout(placeSegments(segments[index], window), blocking),
      ]),
    ),
  };
}

export function blockDensity(minutes: number): BlockDensity {
  if (minutes < SHORT_BLOCK_MINUTES) return "compact";

  return minutes < MINUTES_PER_HOUR ? "short" : "full";
}
