import type { RoomOccupancyEntry } from "@/shared/types/room";
import { occupancyTone, roomSituation } from "./occupancy";

describe("occupancyTone", () => {
  test("85% ou mais é perigo, 60% ou mais é alerta, abaixo é sucesso e sem taxa é neutro", () => {
    expect([occupancyTone(85), occupancyTone(84), occupancyTone(60), occupancyTone(59), occupancyTone(null)]).toEqual([
      "danger",
      "warning",
      "warning",
      "success",
      "primary",
    ]);
  });
});

describe("roomSituation", () => {
  const room: RoomOccupancyEntry = { id: "r1", name: "Sala 1", rate: 50, busy_minutes: 60, in_use: null, maintenance: null };
  const inUse = { appointment_id: "a1", client_name: "Maria", professional_name: "Ana", ends_at: "2026-10-08T17:30:00Z" };
  const maintenance = { window_id: "m1", ends_at: "2026-10-11T02:00:00Z", notes: null };

  test("manutenção vence uso, uso vence sala livre, e sem dado mostra traço, tudo no fuso da clínica", () => {
    expect(roomSituation({ ...room, in_use: inUse, maintenance }, "America/Sao_Paulo").text).toBe(
      "Em manutenção · previsão de retorno 10/10/2026",
    );
    expect(roomSituation({ ...room, in_use: inUse }, "America/Sao_Paulo").text).toBe("Maria · Ana até 14:30");
    expect(roomSituation(room).text).toBe("Nenhum atendimento agora");
    expect(roomSituation(undefined).text).toBe("—");
  });
});
