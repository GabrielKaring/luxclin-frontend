import type { Appointment } from "@/shared/types/appointment";
import { appointment } from "../../../../tests/support/factories";
import { filterAgenda } from "./filters";

const LASER = "eq-laser";
const loaded: Appointment[] = [
  appointment({ id: "cancelado-sala1-laser", room_id: "sala-1", equipment_ids: [LASER], status: "cancelled" }),
  appointment({ id: "sala1-laser", room_id: "sala-1", equipment_ids: [LASER] }),
  appointment({ id: "sala1-sem-aparelho", room_id: "sala-1", equipment_ids: [] }),
  appointment({ id: "sala2-laser", room_id: "sala-2", equipment_ids: [LASER] }),
];

describe("filterAgenda", () => {
  it.each([
    [{ roomId: "", equipmentId: LASER }, ["cancelado-sala1-laser", "sala1-laser", "sala2-laser"]],
    [{ roomId: "sala-1", equipmentId: "" }, ["cancelado-sala1-laser", "sala1-laser", "sala1-sem-aparelho"]],
    [{ roomId: "sala-1", equipmentId: LASER }, ["cancelado-sala1-laser", "sala1-laser"]],
  ])("com %o, conta exatamente os atendimentos que ficam na grade, cancelados incluídos", (filters, ids) => {
    const { appointments, count } = filterAgenda(loaded, filters);

    expect(appointments.map((a) => a.id)).toEqual(ids);
    expect(count).toBe(ids.length);
  });

  it("enquanto a agenda não carregou, não há contador e a grade fica vazia", () => {
    expect(filterAgenda(undefined, { roomId: "sala-1", equipmentId: "" })).toEqual({ appointments: [], count: undefined });
  });
});
