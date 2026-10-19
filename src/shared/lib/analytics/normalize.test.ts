import { normalizeAgeBands, normalizeClientRecommendation } from "./normalize";

function recommendation(id: string, score: number | string) {
  return {
    procedure_id: id,
    procedure_name: `Procedimento ${id}`,
    propensity_score: score,
    evidence: { share_percent: "40", sample_size: 25, summary: "Pacientes parecidas fizeram." },
  };
}

const payload = {
  client_id: "c1",
  age_band: "30-39",
  missing_age: false,
  below_minimum_age: false,
  feature_date: "2026-10-01",
  feature_version: "v3",
  model_version: "m7",
  low_confidence: false,
  recommendations: [recommendation("a", 0.2), recommendation("b", "0.9"), recommendation("c", 0.5)],
};

describe("normalizeClientRecommendation", () => {
  test("ordena as recomendações por propensão decrescente e trata lista nula como vazia", () => {
    expect(normalizeClientRecommendation(payload).recommendations.map((item) => item.procedure_id)).toEqual([
      "b",
      "c",
      "a",
    ]);
    expect(normalizeClientRecommendation({ ...payload, recommendations: null }).recommendations).toEqual([]);
  });

  test("recusa item nulo na lista, campo obrigatório em branco e data de cálculo inválida", () => {
    expect(() => normalizeClientRecommendation({ ...payload, recommendations: [null] })).toThrow(
      "Não foi possível ler o campo procedimento recomendado da recomendação.",
    );
    expect(() => normalizeClientRecommendation({ ...payload, model_version: " " })).toThrow("versão do modelo");
    expect(() => normalizeClientRecommendation({ ...payload, feature_date: "2026-10-1" })).toThrow(
      "data de cálculo",
    );
  });

  test("faixa etária em branco vira null, já que ela é opcional na paciente", () => {
    expect(normalizeClientRecommendation({ ...payload, age_band: "  " }).age_band).toBeNull();
  });
});

describe("normalizeAgeBands", () => {
  test("exige lista de textos", () => {
    expect(normalizeAgeBands(["18-29", "30-39"])).toEqual(["18-29", "30-39"]);
    expect(() => normalizeAgeBands({ bands: [] })).toThrow("faixas etárias");
    expect(() => normalizeAgeBands(["18-29", ""])).toThrow("faixa etária");
  });
});
