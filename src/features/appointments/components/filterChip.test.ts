import { filterChipLabel, filterChipSuffix } from "./filterChip";

describe("contador do chip de filtro", () => {
  it("anuncia os agendamentos no plural e no singular, e fica sem número enquanto não há dado", () => {
    expect(filterChipLabel("Filtrar por sala", 3)).toBe("Filtrar por sala, 3 agendamentos no período");
    expect(filterChipLabel("Filtrar por sala", 1)).toBe("Filtrar por sala, 1 agendamento no período");
    expect(filterChipLabel("Filtrar por sala", undefined)).toBe("Filtrar por sala");
    expect(filterChipSuffix(undefined)).toBe("");
  });
});
