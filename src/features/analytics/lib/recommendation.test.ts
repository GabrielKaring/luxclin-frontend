import { clientProfileLabel } from "./recommendation";

describe("clientProfileLabel", () => {
  test("esconde o perfil abaixo da idade mínima, usa a faixa quando existe e o conjunto geral quando não", () => {
    expect(clientProfileLabel({ age_band: "30-39", below_minimum_age: true })).toBeNull();
    expect(clientProfileLabel({ age_band: "30-39", below_minimum_age: false })).toBe("Perfil da faixa 30-39");
    expect(clientProfileLabel({ age_band: null, below_minimum_age: false })).toBe("Conjunto geral da clínica");
  });
});
