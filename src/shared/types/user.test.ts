import { ROLE_LABELS, roleLabel } from "./user";

describe("roleLabel", () => {
  test("rotula o papel client como Paciente, e nenhum papel fala em cliente", () => {
    expect(roleLabel("client")).toBe("Paciente");
    for (const label of Object.values(ROLE_LABELS)) {
      expect(label).not.toMatch(/cliente/i);
    }
  });
});
