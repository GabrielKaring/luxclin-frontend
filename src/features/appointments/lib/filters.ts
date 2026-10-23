import type { Appointment } from "@/shared/types/appointment";

export interface FilteredAgenda {
  appointments: Appointment[];
  count: number | undefined;
}

export function filterAgenda(
  loaded: readonly Appointment[] | undefined,
  { roomId, equipmentId }: Readonly<{ roomId: string; equipmentId: string }>,
): FilteredAgenda {
  const appointments = (loaded ?? []).filter(
    (a) => (!roomId || a.room_id === roomId) && (!equipmentId || a.equipment_ids.includes(equipmentId)),
  );

  return { appointments, count: loaded ? appointments.length : undefined };
}
