import { Plus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { ColumnLayout, PlacedAppointment } from "../lib/timeline";
import type { NowPosition } from "../lib/now";

export const HOUR_HEIGHT_PX = 64;

const MINUTES_PER_HOUR = 60;
const CREATE_STRIP_PX = 16;

function toPx(minutes: number): string {
  return `${(minutes * HOUR_HEIGHT_PX) / MINUTES_PER_HOUR}px`;
}

export function hourRows(count: number): string {
  return `auto repeat(${count}, ${HOUR_HEIGHT_PX}px)`;
}

function AgendaNowLine({ offset }: Readonly<{ offset: number }>) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 z-2 h-0.5 -translate-y-1/2 bg-brand"
      style={{ top: toPx(offset) }}
    />
  );
}

interface AgendaHourLabelProps {
  time: string;
  now?: NowPosition & { label: string };
}

export function AgendaHourLabel({ time, now }: Readonly<AgendaHourLabelProps>) {
  return (
    <div className="relative border-b border-neutral-100 px-2 py-2 text-right text-caption">
      {time}
      {now && (
        <span
          aria-hidden
          className="lux-num pointer-events-none absolute right-1 z-2 -translate-y-1/2 rounded-pill bg-brand px-1.5 text-body-sm font-semibold text-white"
          style={{ top: toPx(now.offset) }}
        >
          {now.label}
        </span>
      )}
    </div>
  );
}

interface AgendaHourCellProps {
  row: number;
  layout?: ColumnLayout;
  createLabel: string;
  onCreate?: () => void;
  renderBlock: (placed: PlacedAppointment) => React.ReactNode;
  today?: boolean;
  nowOffset?: number;
}

export function AgendaHourCell({
  row,
  layout,
  createLabel,
  onCreate,
  renderBlock,
  today = false,
  nowOffset,
}: Readonly<AgendaHourCellProps>) {
  const cellClass = cn("relative border-b border-l border-neutral-100", today && "bg-blush");
  const nowLine = nowOffset !== undefined && <AgendaNowLine offset={nowOffset} />;
  const starting = layout?.byRow.get(row) ?? [];
  const shared = layout?.sharedRows.has(row) ?? false;
  const blocked = layout?.blockedRows.has(row) ?? false;
  const reservesStrip = Boolean(onCreate) && (layout?.sharedRows.size ?? 0) > 0;
  const usable = reservesStrip ? `(100% - ${CREATE_STRIP_PX}px)` : "100%";

  if (!shared && !blocked) {
    if (!onCreate) return <div className={cellClass}>{nowLine}</div>;

    return (
      <button
        type="button"
        aria-label={createLabel}
        onClick={onCreate}
        className={cn(cellClass, "text-left hover:bg-neutral-50")}
      >
        {nowLine}
      </button>
    );
  }

  return (
    <div className={cellClass}>
      {starting.map((placed) => (
        <div
          key={placed.appointment.id}
          className="absolute z-1 px-0.5 py-px"
          style={{
            top: toPx(placed.top - row * MINUTES_PER_HOUR),
            height: toPx(placed.height),
            left: `calc(${usable} * ${placed.lane / placed.lanes})`,
            width: `calc(${usable} / ${placed.lanes})`,
          }}
        >
          {renderBlock(placed)}
        </div>
      ))}
      {onCreate && shared && (
        <button
          type="button"
          aria-label={createLabel}
          onClick={onCreate}
          style={{ width: CREATE_STRIP_PX }}
          className="group absolute inset-y-0 right-0 flex items-center justify-center text-neutral-600 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
        >
          <Plus className="size-3 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:text-neutral-500 [@media(hover:none)]:opacity-100" />
        </button>
      )}
      {nowLine}
    </div>
  );
}
