"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEquipmentOptions } from "@/shared/api/lookups";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { isAccessDenied } from "@/shared/lib/http-error";
import { useCan } from "@/shared/providers/permissions-provider";
import {
  AccessDeniedNotice,
  Button,
  LuxPageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui";
import { useRooms } from "../hooks/useRooms";
import { useEquipment } from "../hooks/useEquipment";
import { useRoomOccupancy } from "../hooks/useRoomOccupancy";
import { RoomsIndicators } from "./RoomsIndicators";
import { RoomsPanel } from "./RoomsPanel";
import { EquipmentPanel } from "./EquipmentPanel";
import { RoomFormDrawer } from "./RoomFormDrawer";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";
import { MaintenancePanel } from "./MaintenancePanel";
import { MaintenanceFormDrawer } from "./MaintenanceFormDrawer";

const ROOMS_TAB = "rooms";
const EQUIPMENT_TAB = "equipment";
const MAINTENANCE_TAB = "maintenance";
const TABS = [ROOMS_TAB, EQUIPMENT_TAB, MAINTENANCE_TAB] as const;
type RoomsTab = (typeof TABS)[number];

const TITLE = "Salas e equipamentos";

const TAB_TRIGGER = "grow px-2 sm:grow-0 sm:px-3.5";

const CREATE_LABEL: Record<RoomsTab, string> = {
  rooms: "Nova sala",
  equipment: "Novo equipamento",
  maintenance: "Agendar manutenção",
};

export function RoomsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const canManage = useCan("resources.manage");
  const [creating, setCreating] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [panelDenied, setPanelDenied] = useState<unknown>(null);

  const tab = TABS.find((candidate) => candidate === searchParams.get("tab")) ?? ROOMS_TAB;

  const rooms = useRooms();
  const equipment = useEquipment();
  const occupancy = useRoomOccupancy();
  const activeEquipment = useEquipmentOptions();

  function handleTabChange(value: string) {
    setCreating(false);
    router.replace(value === ROOMS_TAB ? "/rooms" : `/rooms?tab=${value}`, { scroll: false });
  }

  const denied =
    panelDenied ??
    [rooms, equipment, occupancy].find((query) => query.isError && isAccessDenied(query.error))
      ?.error;

  if (denied) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <AccessDeniedNotice
          error={denied}
          message="Seu perfil não tem acesso às salas e aos equipamentos da clínica. Fale com um administrador se precisar dele."
        />
      </div>
    );
  }

  const openCreate = canManage ? () => setCreating(true) : undefined;
  const openSchedule = canManage ? () => setScheduling(true) : undefined;

  return (
    <div>
      <LuxPageHeader
        title={TITLE}
        subtitle={subtitle(rooms.data?.meta.total, equipment.data?.meta.total)}
        actions={
          canManage && (
            <>
              {tab !== MAINTENANCE_TAB && (
                <Button variant="outline" disabled={!hydrated} onClick={() => setScheduling(true)}>
                  Agendar manutenção
                </Button>
              )}
              <Button
                disabled={!hydrated}
                onClick={() => (tab === MAINTENANCE_TAB ? setScheduling(true) : setCreating(true))}
              >
                {CREATE_LABEL[tab]}
              </Button>
            </>
          )
        }
      />

      <RoomsIndicators
        occupancy={occupancy}
        equipment={{
          active: activeEquipment.data?.length,
          total: equipment.data?.meta.total,
          failed: activeEquipment.isError || equipment.isError,
        }}
      />

      <Tabs value={tab} onValueChange={handleTabChange} className="mt-6">
        <TabsList aria-label="Salas e equipamentos">
          <TabsTrigger value={ROOMS_TAB} className={TAB_TRIGGER}>
            Salas
            {rooms.data && (
              <span className="lux-num ml-1.5 hidden sm:inline">{rooms.data.meta.total}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value={EQUIPMENT_TAB} className={TAB_TRIGGER}>
            Equipamentos
            {equipment.data && (
              <span className="lux-num ml-1.5 hidden sm:inline">{equipment.data.meta.total}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value={MAINTENANCE_TAB} className={TAB_TRIGGER}>
            Manutenções
          </TabsTrigger>
        </TabsList>

        <TabsContent value={ROOMS_TAB} className="pt-6">
          <RoomsPanel onCreate={openCreate} onAccessDenied={setPanelDenied} />
        </TabsContent>
        <TabsContent value={EQUIPMENT_TAB} className="pt-6">
          <EquipmentPanel onCreate={openCreate} onAccessDenied={setPanelDenied} />
        </TabsContent>
        <TabsContent value={MAINTENANCE_TAB} className="pt-6">
          <MaintenancePanel onCreate={openSchedule} onAccessDenied={setPanelDenied} />
        </TabsContent>
      </Tabs>

      {creating && tab === ROOMS_TAB && <RoomFormDrawer onClose={() => setCreating(false)} />}
      {creating && tab === EQUIPMENT_TAB && (
        <EquipmentFormDrawer onClose={() => setCreating(false)} />
      )}
      {scheduling && <MaintenanceFormDrawer onClose={() => setScheduling(false)} />}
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
