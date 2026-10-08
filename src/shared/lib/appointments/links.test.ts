import { agendaAppointmentHref } from "./links";

describe("agendaAppointmentHref", () => {
  test("abre a agenda no dia da clínica, que às 21h de São Paulo é o anterior ao de UTC, com o id codificado", () => {
    expect(agendaAppointmentHref("a/1 b", "2026-10-08T00:00:00Z", "America/Sao_Paulo")).toBe(
      "/appointments?date=2026-10-07&appointment=a%2F1%20b",
    );
  });
});
