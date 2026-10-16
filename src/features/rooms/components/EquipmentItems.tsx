"use client";

import { cn } from "@/shared/lib/utils";
import { CARD_FRAME, LuxTd, LuxToggle, LuxTr } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import type { EquipmentOccupancyState } from "../lib/equipmentOccupancy";
import { EquipmentActions } from "./EquipmentActions";
import { EquipmentOccupancyCell } from "./EquipmentOccupancyCell";

export interface EquipmentItemHandlers {
  togglingId: string | null;
  occupancyOf: (equipmentId: string) => EquipmentOccupancyState;
  onToggleActive: (equipment: Equipment) => void;
  onEdit: (equipment: Equipment) => void;
  onDelete: (equipment: Equipment) => void;
}

function equipmentLocation(equipment: Equipment): string {
  return equipment.room?.name ?? "Portátil";
}

function ActiveToggle({
  equipment,
  busy,
  onToggle,
}: Readonly<{ equipment: Equipment; busy: boolean; onToggle: () => void }>) {
  return (
    <LuxToggle
      checked={equipment.is_active}
      disabled={busy}
      label={`Equipamento ativo: ${equipment.name}`}
      onCheckedChange={onToggle}
    />
  );
}

export function EquipmentRow({
  equipment,
  togglingId,
  occupancyOf,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<EquipmentItemHandlers & { equipment: Equipment }>) {
  const busy = equipment.id === togglingId;

  return (
    <LuxTr className="hover:bg-neutral-50">
      <LuxTd className="font-medium">{equipment.name}</LuxTd>
      <LuxTd className="text-neutral-600">{equipment.model ?? "—"}</LuxTd>
      <LuxTd className="text-neutral-600">{equipment.serial_number ?? "—"}</LuxTd>
      <LuxTd className="text-neutral-600">{equipmentLocation(equipment)}</LuxTd>
      <LuxTd className="lux-num text-neutral-600">{equipment.sessions_count}</LuxTd>
      <LuxTd className="min-w-56 max-w-72">
        <EquipmentOccupancyCell state={occupancyOf(equipment.id)} />
      </LuxTd>
      <LuxTd>
        <ActiveToggle equipment={equipment} busy={busy} onToggle={() => onToggleActive(equipment)} />
      </LuxTd>
      <LuxTd className="text-right">
        <EquipmentActions
          name={equipment.name}
          busy={busy}
          onEdit={() => onEdit(equipment)}
          onDelete={() => onDelete(equipment)}
        />
      </LuxTd>
    </LuxTr>
  );
}

function EquipmentCard({
  equipment,
  togglingId,
  occupancyOf,
  onToggleActive,
  onEdit,
  onDelete,
}: Readonly<EquipmentItemHandlers & { equipment: Equipment }>) {
  const busy = equipment.id === togglingId;
  const details = [equipment.model, equipment.serial_number && `Nº ${equipment.serial_number}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="space-y-3 px-4 py-3.5">
      <div className="min-w-0 text-body-sm">
        <p className="truncate font-medium">{equipment.name}</p>
        {details && <p className="truncate text-neutral-600">{details}</p>}
        <p className="text-caption">
          {equipmentLocation(equipment)} ·{" "}
          <span className="lux-num">{equipment.sessions_count}</span>{" "}
          {equipment.sessions_count === 1 ? "sessão" : "sessões"}
        </p>
      </div>
      <EquipmentOccupancyCell state={occupancyOf(equipment.id)} />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ActiveToggle equipment={equipment} busy={busy} onToggle={() => onToggleActive(equipment)} />
          <span className="text-caption">Ativo</span>
        </div>
        <EquipmentActions
          name={equipment.name}
          busy={busy}
          onEdit={() => onEdit(equipment)}
          onDelete={() => onDelete(equipment)}
        />
      </div>
    </li>
  );
}

export function EquipmentCardList({
  equipment,
  ...handlers
}: Readonly<EquipmentItemHandlers & { equipment: Equipment[] }>) {
  return (
    <ul
      aria-label="Equipamentos da clínica"
      className={cn(CARD_FRAME, "divide-y divide-neutral-100 md:hidden")}
    >
      {equipment.map((item) => (
        <EquipmentCard key={item.id} equipment={item} {...handlers} />
      ))}
    </ul>
  );
}
