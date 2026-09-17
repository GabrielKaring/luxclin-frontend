"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, LuxPageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui";
import { useRooms } from "../hooks/useRooms";
import { useEquipment } from "../hooks/useEquipment";
import { RoomsPanel } from "./RoomsPanel";
import { EquipmentPanel } from "./EquipmentPanel";
import { RoomFormDrawer } from "./RoomFormDrawer";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";

const ROOMS_TAB = "rooms";
const EQUIPMENT_TAB = "equipment";

export function RoomsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const [creating, setCreating] = useState(false);

  const tab = searchParams.get("tab") === EQUIPMENT_TAB ? EQUIPMENT_TAB : ROOMS_TAB;
  const onEquipment = tab === EQUIPMENT_TAB;

  const rooms = useRooms();
  const equipment = useEquipment();

  function handleTabChange(value: string) {
    setCreating(false);
    router.replace(value === EQUIPMENT_TAB ? `/rooms?tab=${EQUIPMENT_TAB}` : "/rooms", {
      scroll: false,
    });
  }

  return (
    <div>
      <LuxPageHeader
        title="Salas e equipamentos"
        subtitle={subtitle(rooms.data?.meta.total, equipment.data?.meta.total)}
        actions={
          <Button disabled={!hydrated} onClick={() => setCreating(true)}>
            {onEquipment ? "Novo equipamento" : "Nova sala"}
          </Button>
        }
      />

      <Tabs value={tab} onValueChange={handleTabChange}>
        <TabsList aria-label="Salas e equipamentos">
          <TabsTrigger value={ROOMS_TAB}>
            Salas
            {rooms.data && <span className="lux-num ml-1.5">{rooms.data.meta.total}</span>}
          </TabsTrigger>
          <TabsTrigger value={EQUIPMENT_TAB}>
            Equipamentos
            {equipment.data && <span className="lux-num ml-1.5">{equipment.data.meta.total}</span>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value={ROOMS_TAB} className="pt-6">
          <RoomsPanel onCreate={() => setCreating(true)} />
        </TabsContent>
        <TabsContent value={EQUIPMENT_TAB} className="pt-6">
          <EquipmentPanel onCreate={() => setCreating(true)} />
        </TabsContent>
      </Tabs>

      {creating && !onEquipment && <RoomFormDrawer onClose={() => setCreating(false)} />}
      {creating && onEquipment && <EquipmentFormDrawer onClose={() => setCreating(false)} />}
    </div>
  );
}

function subtitle(rooms?: number, equipment?: number): string | undefined {
  const parts = [
    rooms === undefined ? null : plural(rooms, "sala", "salas"),
    equipment === undefined ? null : plural(equipment, "equipamento", "equipamentos"),
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(" · ") : undefined;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
