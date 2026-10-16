"use client";

import { Trash2 } from "lucide-react";
import { formatDateTimeIn } from "@/shared/lib/datetime";
import { cn } from "@/shared/lib/utils";
import { Button, CARD_FRAME, LuxBadge, LuxTd, LuxTr } from "@/shared/ui";
import type { MaintenanceWindow } from "@/shared/types/maintenance";
import { maintenancePhase, PHASE_BADGE } from "../lib/maintenance";

interface MaintenanceItemProps {
  timeZone: string | undefined;
  cancelling: boolean;
  onCancel: (item: MaintenanceWindow) => void;
}

function resourceName(item: MaintenanceWindow): string {
  return item.resource.name ?? "Recurso removido";
}

function resourceType(item: MaintenanceWindow): string {
  return item.resource.type === "room" ? "Sala" : "Equipamento";
}

function PhaseBadge({ item }: Readonly<{ item: MaintenanceWindow }>) {
  const phase = PHASE_BADGE[maintenancePhase(item)];

  return (
    <LuxBadge variant={phase.variant} dot>
      {phase.label}
    </LuxBadge>
  );
}

function CancelButton({
  item,
  cancelling,
  onCancel,
}: Readonly<{ item: MaintenanceWindow } & Omit<MaintenanceItemProps, "timeZone">>) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={`Cancelar manutenção de ${resourceName(item)}`}
      className="text-danger-fg hover:text-danger-fg"
      disabled={cancelling}
      onClick={() => onCancel(item)}
    >
      <Trash2 className="size-4" />
    </Button>
  );
}

export function MaintenanceRow({
  item,
  timeZone,
  cancelling,
  onCancel,
}: Readonly<MaintenanceItemProps & { item: MaintenanceWindow }>) {
  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">
        {resourceName(item)}
        <span className="ml-2 text-body-sm font-normal text-neutral-600">{resourceType(item)}</span>
      </LuxTd>
      <LuxTd className="lux-num text-neutral-600">{formatDateTimeIn(item.starts_at, timeZone)}</LuxTd>
      <LuxTd className="lux-num text-neutral-600">{formatDateTimeIn(item.ends_at, timeZone)}</LuxTd>
      <LuxTd className="text-neutral-600">{item.notes ?? "—"}</LuxTd>
      <LuxTd>
        <PhaseBadge item={item} />
      </LuxTd>
      <LuxTd className="text-right">
        <CancelButton item={item} cancelling={cancelling} onCancel={onCancel} />
      </LuxTd>
    </LuxTr>
  );
}

export function MaintenanceCardList({
  items,
  timeZone,
  cancelling,
  onCancel,
}: Readonly<MaintenanceItemProps & { items: MaintenanceWindow[] }>) {
  return (
    <ul
      aria-label="Manutenções da clínica"
      className={cn(CARD_FRAME, "divide-y divide-neutral-100 md:hidden")}
    >
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-3 px-4 py-3.5">
          <div className="min-w-0 flex-1 space-y-1 text-body-sm">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="min-w-0 truncate font-medium">{resourceName(item)}</span>
              <span className="text-neutral-600">{resourceType(item)}</span>
              <PhaseBadge item={item} />
            </div>
            <p className="lux-num text-neutral-600">
              {formatDateTimeIn(item.starts_at, timeZone)} até {formatDateTimeIn(item.ends_at, timeZone)}
            </p>
            {item.notes && <p className="text-caption break-words">{item.notes}</p>}
          </div>
          <CancelButton item={item} cancelling={cancelling} onCancel={onCancel} />
        </li>
      ))}
    </ul>
  );
}
