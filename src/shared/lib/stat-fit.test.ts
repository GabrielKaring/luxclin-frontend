import { statFit } from "./stat-fit";

function cqiOf(value: string): number {
  const fit = statFit(value);
  expect(fit).toMatch(/^\d+(\.\d+)?cqi$/);
  return Number.parseFloat(fit!);
}

describe("statFit", () => {
  it("não dá tamanho a valor vazio", () => {
    expect(statFit("")).toBeUndefined();
  });

  it("encolhe o tamanho quanto mais longo o valor", () => {
    expect(cqiOf("R$ 1.245.300,00")).toBeLessThan(cqiOf("R$ 18.450,00"));
  });

  it("dá tamanho finito a percentual e a valor com caracteres fora da tabela, que também ocupam largura", () => {
    expect(Number.isFinite(cqiOf("85%"))).toBe(true);
    expect(cqiOf("12 mil")).toBeLessThan(cqiOf("12"));
  });
});
