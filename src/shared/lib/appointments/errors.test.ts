import { conflictLabel, type ConflictResource } from "./errors";

describe("conflictLabel", () => {
  test("nomeia o recurso em conflito e usa o rótulo genérico para recurso que a tela não conhece", () => {
    expect(conflictLabel("room")).toBe("Sala já ocupada neste horário");
    expect(conflictLabel("vehicle" as ConflictResource)).toBe("Conflito de recurso detectado");
  });
});
