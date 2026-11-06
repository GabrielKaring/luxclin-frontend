import { AnalyticsPayloadError } from "./errors";
import {
  type ApiClientNextProcedure,
  type ApiNextProcedureRules,
  normalizeClientNextProcedure,
  normalizeNextProcedureRules,
} from "./nextProcedure";

const evidence = { share_percent: 41.7, sample_size: 24, summary: "De 24 pacientes, 41.7% fizeram Peeling." };

const rule = {
  procedure_id: "r1",
  procedure_name: "Peeling",
  support_count: 10,
  confidence: 0.4167,
  lift: 1.6,
  days_p25: 21.5,
  days_median: 30.5,
  days_p75: 45.5,
  evidence,
};

const rules: ApiNextProcedureRules = {
  procedure_id: "p1",
  procedure_name: "Limpeza de pele",
  age_band: "25-34",
  feature_date: "2026-09-27",
  feature_version: "v3",
  model_version: "age-band-sequence-0.3.0",
  horizon_days: 180,
  cohort_size: 24,
  low_confidence: false,
  rules: [rule],
};

function suggestion(windowStatus: string) {
  return {
    procedure_id: `s-${windowStatus}`,
    procedure_name: "Peeling",
    confidence: 0.4167,
    lift: 1.6,
    expected_from: "2026-09-24",
    expected_on: "2026-10-03",
    expected_to: "2026-10-18",
    window_status: windowStatus,
    evidence,
  };
}

const client: ApiClientNextProcedure = {
  client_id: "c1",
  feature_date: "2026-09-27",
  feature_version: "v3",
  model_version: "age-band-sequence-0.3.0",
  age_band: "25-34",
  missing_age: false,
  below_minimum_age: false,
  low_confidence: false,
  last_procedure: { procedure_id: "p1", procedure_name: "Limpeza de pele", days_since: 25 },
  suggestions: [suggestion("open")],
};

describe("normalizadores dos próximos procedimentos", () => {
  it("aceita os campos que o contrato declara nulos e as três situações da janela", () => {
    const byBand = normalizeNextProcedureRules({
      ...rules,
      age_band: null,
      cohort_size: null,
      rules: [{ ...rule, lift: null }],
    });
    expect(byBand).toMatchObject({ age_band: null, cohort_size: null, rules: [{ lift: null }] });
    expect(normalizeNextProcedureRules({ ...rules, rules: null }).rules).toEqual([]);

    expect(normalizeClientNextProcedure({ ...client, last_procedure: null }).last_procedure).toBeNull();
    expect(
      normalizeClientNextProcedure({
        ...client,
        last_procedure: { procedure_id: "p1", procedure_name: null, days_since: 25 },
      }).last_procedure,
    ).toEqual({ procedure_id: "p1", procedure_name: null, days_since: 25 });
    expect(
      normalizeClientNextProcedure({
        ...client,
        suggestions: [suggestion("upcoming"), suggestion("open"), suggestion("overdue")],
      }).suggestions.map((item) => item.window_status),
    ).toEqual(expect.arrayContaining(["upcoming", "open", "overdue"]));
  });

  it.each([
    ["confiança ilegível na regra", () => normalizeNextProcedureRules({ ...rules, rules: [{ ...rule, confidence: "abc" }] })],
    ["janela típica ausente na regra", () => normalizeNextProcedureRules({ ...rules, rules: [{ ...rule, days_median: undefined as unknown as number }] })],
    ["regra nula na lista", () => normalizeNextProcedureRules({ ...rules, rules: [null] })],
    ["evidência sem resumo", () => normalizeNextProcedureRules({ ...rules, rules: [{ ...rule, evidence: { ...evidence, summary: "" } }] })],
    ["nome do procedimento de origem em branco", () => normalizeNextProcedureRules({ ...rules, procedure_name: " " })],
    ["data dos dados fora do formato", () => normalizeNextProcedureRules({ ...rules, feature_date: "27/09/2026" })],
    ["situação da janela fora das três previstas", () => normalizeClientNextProcedure({ ...client, suggestions: [suggestion("late")] })],
    ["data esperada fora do formato", () => normalizeClientNextProcedure({ ...client, suggestions: [{ ...suggestion("open"), expected_on: "2026-10-3" }] })],
    ["dias desde o último procedimento ilegível", () => normalizeClientNextProcedure({ ...client, last_procedure: { procedure_id: "p1", procedure_name: null, days_since: "x" } })],
  ])("recusa %s com AnalyticsPayloadError", (_case, normalize) => {
    expect(normalize).toThrow(AnalyticsPayloadError);
  });
});
