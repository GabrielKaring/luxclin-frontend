import { normalizeAppointment, type ApiAppointment } from "./normalize";

const dto: ApiAppointment = {
  id: "a1",
  status: "pending",
  starts_at: "2026-10-08T13:00:00Z",
  ends_at: "2026-10-08T13:45:00Z",
  notes: null,
  review_reason: null,
  client_id: "c1",
  professional_id: "p1",
  procedure_id: "pr1",
  room_id: null,
  equipment_ids: ["e1"],
  client: { id: "c1", name: "Maria" },
  professional: { id: "p1", name: "Ana" },
  procedure: { id: "pr1", name: "Limpeza", duration_minutes: 45 },
  room: null,
  created_at: "2026-10-01T10:00:00Z",
};

describe("normalizeAppointment", () => {
  test("traduz o agendamento da API para a agenda, com duração em minutos, nulos como ausentes e nomes das relações", () => {
    expect(normalizeAppointment(dto)).toEqual({
      id: "a1",
      patient_id: "c1",
      professional_id: "p1",
      procedure_id: "pr1",
      room_id: undefined,
      equipment_ids: ["e1"],
      scheduled_at: "2026-10-08T13:00:00Z",
      ends_at: "2026-10-08T13:45:00Z",
      duration_minutes: 45,
      status: "scheduled",
      notes: undefined,
      review_reason: undefined,
      reminder: null,
      created_at: "2026-10-01T10:00:00Z",
      updated_at: "2026-10-01T10:00:00Z",
      patient_name: "Maria",
      professional_name: "Ana",
      procedure_name: "Limpeza",
      room_name: undefined,
    });
  });

  test.each([
    { reminder: { status: "queued", reason: null, sent_at: null }, expected: { status: "queued" } },
    {
      reminder: { status: "sent", reason: null, sent_at: "2026-10-07T13:30:00Z" },
      expected: { status: "sent", sentAt: "2026-10-07T13:30:00Z" },
    },
    {
      reminder: { status: "not_sent", reason: "missing_email", sent_at: null },
      expected: { status: "not_sent", reason: "missing_email" },
    },
  ])("traduz o lembrete $reminder.status com o que a agenda precisa dele", ({ reminder, expected }) => {
    expect(normalizeAppointment({ ...dto, reminder }).reminder).toEqual(expected);
  });

  test("sem horário de término, a duração é zero", () => {
    expect(normalizeAppointment({ ...dto, ends_at: null }).duration_minutes).toBe(0);
  });
});
