import type {
  ClientNextProcedure,
  LastProcedure,
  NextProcedureRule,
  NextProcedureRules,
  NextProcedureSuggestion,
  NextProcedureWindowStatus,
} from "@/shared/types/analytics";
import { AnalyticsPayloadError } from "./errors";
import {
  type ApiRecommendationEvidence,
  normalizeEvidence,
  optionalText,
  requireDate,
  requireObject,
  requireText,
  toNumber,
} from "./normalize";

type ApiNumber = number | string;

export interface ApiNextProcedureRule {
  procedure_id: string;
  procedure_name: string;
  support_count: ApiNumber;
  confidence: ApiNumber;
  lift: ApiNumber | null;
  days_p25: ApiNumber;
  days_median: ApiNumber;
  days_p75: ApiNumber;
  evidence: ApiRecommendationEvidence;
}

interface ApiNextProcedureSnapshot {
  feature_date: string;
  feature_version: string;
  model_version: string;
  low_confidence: boolean;
}

export interface ApiNextProcedureRules extends ApiNextProcedureSnapshot {
  procedure_id: string;
  procedure_name: string;
  age_band: string | null;
  horizon_days: ApiNumber;
  cohort_size: ApiNumber | null;
  rules: (ApiNextProcedureRule | null)[] | null;
}

export interface ApiNextProcedureSuggestion {
  procedure_id: string;
  procedure_name: string;
  confidence: ApiNumber;
  lift: ApiNumber | null;
  expected_from: string;
  expected_on: string;
  expected_to: string;
  window_status: string;
  evidence: ApiRecommendationEvidence;
}

export interface ApiLastProcedure {
  procedure_id: string;
  procedure_name: string | null;
  days_since: ApiNumber;
}

export interface ApiClientNextProcedure extends ApiNextProcedureSnapshot {
  client_id: string;
  age_band: string | null;
  missing_age: boolean;
  below_minimum_age: boolean;
  last_procedure: ApiLastProcedure | null;
  suggestions: (ApiNextProcedureSuggestion | null)[] | null;
}

const WINDOW_STATUSES: readonly NextProcedureWindowStatus[] = ["upcoming", "open", "overdue"];

function optionalNumber(field: string, value: ApiNumber | null | undefined): number | null {
  return value === null || value === undefined ? null : toNumber(field, value);
}

function requireWindowStatus(value: unknown): NextProcedureWindowStatus {
  const status = WINDOW_STATUSES.find((candidate) => candidate === value);
  if (status === undefined) throw new AnalyticsPayloadError("situação da janela");

  return status;
}

function normalizeList<Api, Item extends { confidence: number }>(
  field: string,
  rows: (Api | null)[] | null | undefined,
  normalizeItem: (row: Api | null | undefined) => Item,
): Item[] {
  if (rows === null || rows === undefined) return [];
  if (!Array.isArray(rows)) throw new AnalyticsPayloadError(field);

  return rows.map(normalizeItem).sort((a, b) => b.confidence - a.confidence);
}

function normalizeRule(item: ApiNextProcedureRule | null | undefined): NextProcedureRule {
  const row = requireObject("procedimento seguinte", item);

  return {
    procedure_id: requireText("identificador do procedimento", row.procedure_id),
    procedure_name: requireText("nome do procedimento", row.procedure_name),
    support_count: toNumber("ocorrências da sequência", row.support_count),
    confidence: toNumber("confiança", row.confidence),
    lift: optionalNumber("lift", row.lift),
    days_p25: toNumber("início da janela típica", row.days_p25),
    days_median: toNumber("mediana da janela típica", row.days_median),
    days_p75: toNumber("fim da janela típica", row.days_p75),
    evidence: normalizeEvidence(row.evidence),
  };
}

function normalizeSuggestion(
  item: ApiNextProcedureSuggestion | null | undefined,
): NextProcedureSuggestion {
  const row = requireObject("procedimento sugerido", item);

  return {
    procedure_id: requireText("identificador do procedimento", row.procedure_id),
    procedure_name: requireText("nome do procedimento", row.procedure_name),
    confidence: toNumber("confiança", row.confidence),
    lift: optionalNumber("lift", row.lift),
    expected_from: requireDate(row.expected_from, "início da janela esperada"),
    expected_on: requireDate(row.expected_on, "data esperada"),
    expected_to: requireDate(row.expected_to, "fim da janela esperada"),
    window_status: requireWindowStatus(row.window_status),
    evidence: normalizeEvidence(row.evidence),
  };
}

function normalizeLastProcedure(
  value: ApiLastProcedure | null | undefined,
): LastProcedure | null {
  if (value === null || value === undefined) return null;

  const row = requireObject("último procedimento", value);

  return {
    procedure_id: requireText("identificador do último procedimento", row.procedure_id),
    procedure_name: optionalText("nome do último procedimento", row.procedure_name),
    days_since: toNumber("dias desde o último procedimento", row.days_since),
  };
}

export function normalizeNextProcedureRules(
  data: ApiNextProcedureRules | null | undefined,
): NextProcedureRules {
  const payload = requireObject("dados", data);

  return {
    procedure_id: requireText("identificador do procedimento", payload.procedure_id),
    procedure_name: requireText("nome do procedimento", payload.procedure_name),
    age_band: optionalText("faixa etária", payload.age_band),
    feature_date: requireDate(payload.feature_date),
    feature_version: requireText("versão das features", payload.feature_version),
    model_version: requireText("versão do modelo", payload.model_version),
    horizon_days: toNumber("horizonte em dias", payload.horizon_days),
    cohort_size: optionalNumber("tamanho da coorte", payload.cohort_size),
    low_confidence: payload.low_confidence === true,
    rules: normalizeList("procedimentos seguintes", payload.rules, normalizeRule),
  };
}

export function normalizeClientNextProcedure(
  data: ApiClientNextProcedure | null | undefined,
): ClientNextProcedure {
  const payload = requireObject("dados", data);

  return {
    client_id: requireText("identificador da paciente", payload.client_id),
    age_band: optionalText("faixa etária", payload.age_band),
    missing_age: payload.missing_age === true,
    below_minimum_age: payload.below_minimum_age === true,
    feature_date: requireDate(payload.feature_date),
    feature_version: requireText("versão das features", payload.feature_version),
    model_version: requireText("versão do modelo", payload.model_version),
    low_confidence: payload.low_confidence === true,
    last_procedure: normalizeLastProcedure(payload.last_procedure),
    suggestions: normalizeList("procedimentos sugeridos", payload.suggestions, normalizeSuggestion),
  };
}
