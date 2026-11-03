import { fakeResponse } from "../../../../tests/support/fetch";
import { AppointmentRequestError, conflictLabel, throwAppointmentError, type ConflictResource } from "./errors";

describe("conflictLabel", () => {
  test("nomeia o recurso em conflito e usa o rótulo genérico para recurso que a tela não conhece", () => {
    expect(conflictLabel("room")).toBe("Sala já ocupada neste horário");
    expect(conflictLabel("vehicle" as ConflictResource)).toBe("Conflito de recurso detectado");
  });
});

describe("throwAppointmentError", () => {
  test("com corpo null, inclusive num 409, lança o erro de agendamento com o status e a mensagem padrão", async () => {
    const thrown = await throwAppointmentError(fakeResponse(409, null)).catch((error: unknown) => error);

    expect(thrown).toBeInstanceOf(AppointmentRequestError);
    expect(thrown).toMatchObject({ status: 409, message: "Ocorreu um erro inesperado. Tente novamente." });
  });
});
