import { Plus } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import type { ColumnLayout, PlacedAppointment } from "../lib/timeline";

export const HOUR_HEIGHT_PX = 64;

const MINUTES_PER_HOUR = 60;
const CREATE_STRIP_PX = 16;

function toPx(minutes: number): string {
  return `${(minutes * HOUR_HEIGHT_PX) / MINUTES_PER_HOUR}px`;
}

export function hourRows(count: number): string {
  return `auto repeat(${count}, ${HOUR_HEIGHT_PX}px)`;
}

interface AgendaHourCellProps {
  row: number;
  layout?: ColumnLayout;
  createLabel: string;
  onCreate?: () => void;
  renderBlock: (placed: PlacedAppointment) => React.ReactNode;
}

export function AgendaHourCell({
  row,
  layout,
  createLabel,
  onCreate,
  renderBlock,
}: Readonly<AgendaHourCellProps>) {
  const cellClass = "relative border-b border-l border-neutral-100";
  const starting = layout?.byRow.get(row) ?? [];
  const shared = layout?.sharedRows.has(row) ?? false;
  const blocked = layout?.blockedRows.has(row) ?? false;
  const reservesStrip = Boolean(onCreate) && (layout?.sharedRows.size ?? 0) > 0;
  const usable = reservesStrip ? `(100% - ${CREATE_STRIP_PX}px)` : "100%";

  if (!shared && !blocked) {
    if (!onCreate) return <div className={cellClass} />;

    return (
      <button
        type="button"
        aria-label={createLabel}
        onClick={onCreate}
        className={cn(cellClass, "text-left hover:bg-neutral-50")}
      />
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
    </div>
  );
}
