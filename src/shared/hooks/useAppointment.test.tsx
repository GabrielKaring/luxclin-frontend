import { renderHook, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../tests/support/render";
import { useAppointment } from "./useAppointment";

const APPOINTMENT = {
  id: "a1",
  status: "completed",
  starts_at: "2026-10-26T20:00:00Z",
  ends_at: "2026-10-26T21:00:00Z",
  notes: null,
  review_reason: null,
  client_id: "c1",
  professional_id: "p1",
  procedure_id: "pr1",
  room_id: "r1",
  equipment_ids: [],
  client: { id: "c1", name: "Maria" },
  professional: { id: "p1", name: "Ana Lima" },
  procedure: { id: "pr1", name: "Limpeza de pele profunda", duration_minutes: 60 },
  room: { id: "r1", name: "Sala 1" },
  created_at: "2026-10-20T10:00:00Z",
};

describe("useAppointment com o indicador de comissão na resposta", () => {
  it.each([true, false])("com generates_commission %s entrega o agendamento com o indicador e os mesmos campos de antes", async (generatesCommission) => {
    mockFetch([
      { path: "/api/proxy/api/v1/appointments/a1", body: { data: { ...APPOINTMENT, generates_commission: generatesCommission } } },
    ]);

    const { result } = renderHook(() => useAppointment("a1", { enabled: true }), {
      wrapper: queryWrapper(createTestQueryClient()),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      id: "a1",
      patient_id: "c1",
      professional_id: "p1",
      procedure_id: "pr1",
      room_id: "r1",
      equipment_ids: [],
      scheduled_at: "2026-10-26T20:00:00Z",
      ends_at: "2026-10-26T21:00:00Z",
      duration_minutes: 60,
      status: "completed",
      notes: undefined,
      review_reason: undefined,
      generates_commission: generatesCommission,
      reminder: null,
      created_at: "2026-10-20T10:00:00Z",
      updated_at: "2026-10-20T10:00:00Z",
      patient_name: "Maria",
      professional_name: "Ana Lima",
      procedure_name: "Limpeza de pele profunda",
      room_name: "Sala 1",
    });
  });
});
