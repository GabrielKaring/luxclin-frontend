import type {
  AgeBandRecommendation,
  ClientRecommendation,
  ProcedureRecommendation,
  RecommendationEvidence,
} from "@/shared/types/analytics";
import { AnalyticsPayloadError } from "./errors";

export interface ApiRecommendationEvidence {
  share_percent: number | string;
  sample_size: number | string;
  summary: string;
}

export interface ApiProcedureRecommendation {
  procedure_id: string;
  procedure_name: string;
  propensity_score: number | string;
  evidence: ApiRecommendationEvidence;
}

interface ApiRecommendationSnapshot {
  feature_date: string;
  feature_version: string;
  model_version: string;
  low_confidence: boolean;
  recommendations: (ApiProcedureRecommendation | null)[] | null;
}

export interface ApiAgeBandRecommendation extends ApiRecommendationSnapshot {
  age_band: string;
}

export interface ApiClientRecommendation extends ApiRecommendationSnapshot {
  client_id: string;
  age_band: string | null;
  missing_age: boolean;
  below_minimum_age: boolean;
}

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function toNumber(field: string, value: number | string | null | undefined): number {
  const raw = typeof value === "string" ? value.trim() : value;
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);

  if (!Number.isFinite(parsed)) throw new AnalyticsPayloadError(field);

  return parsed;
}

export function requireText(field: string, value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new AnalyticsPayloadError(field);

  return value;
}

export function optionalText(field: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new AnalyticsPayloadError(field);

  return value.trim() ? value : null;
}

export function requireDate(value: unknown, field = "data de cálculo"): string {
  if (typeof value !== "string" || !DATE.test(value)) throw new AnalyticsPayloadError(field);

  return value;
}

export function requireObject<T extends object>(field: string, value: T | null | undefined): T {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new AnalyticsPayloadError(field);
  }

  return value;
}

export function normalizeEvidence(
  evidence: ApiRecommendationEvidence | null | undefined,
): RecommendationEvidence {
  return {
    share_percent: toNumber("percentual da evidência", evidence?.share_percent),
    sample_size: toNumber("tamanho da amostra", evidence?.sample_size),
    summary: requireText("resumo da evidência", evidence?.summary),
  };
}

function normalizeRecommendation(
  item: ApiProcedureRecommendation | null | undefined,
): ProcedureRecommendation {
  const row = requireObject("procedimento recomendado", item);

  return {
    procedure_id: requireText("identificador do procedimento", row.procedure_id),
    procedure_name: requireText("nome do procedimento", row.procedure_name),
    propensity_score: toNumber("propensão", row.propensity_score),
    evidence: normalizeEvidence(row.evidence),
  };
}

function normalizeRecommendations(
  rows: (ApiProcedureRecommendation | null)[] | null,
): ProcedureRecommendation[] {
  if (rows === null || rows === undefined) return [];
  if (!Array.isArray(rows)) throw new AnalyticsPayloadError("recomendações");

  return rows
    .map(normalizeRecommendation)
    .sort((a, b) => b.propensity_score - a.propensity_score);
}

export function normalizeAgeBandRecommendation(
  data: ApiAgeBandRecommendation | null | undefined,
): AgeBandRecommendation {
  const payload = requireObject("dados", data);

  return {
    age_band: requireText("faixa etária", payload.age_band),
    feature_date: requireDate(payload.feature_date),
    feature_version: requireText("versão das features", payload.feature_version),
    model_version: requireText("versão do modelo", payload.model_version),
    low_confidence: payload.low_confidence === true,
    recommendations: normalizeRecommendations(payload.recommendations),
  };
}

export function normalizeClientRecommendation(
  data: ApiClientRecommendation | null | undefined,
): ClientRecommendation {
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
    recommendations: normalizeRecommendations(payload.recommendations),
  };
}

export function normalizeAgeBands(bands: unknown): string[] {
  if (!Array.isArray(bands)) throw new AnalyticsPayloadError("faixas etárias");

  return bands.map((band) => requireText("faixa etária", band));
}
