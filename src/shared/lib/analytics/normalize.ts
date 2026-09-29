import type {
  AgeBand,
  AgeBandRecommendation,
  ClientRecommendation,
  ProcedureRecommendation,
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
  recommendations: ApiProcedureRecommendation[] | null;
}

export interface ApiAgeBandRecommendation extends ApiRecommendationSnapshot {
  age_band: AgeBand;
}

export interface ApiClientRecommendation extends ApiRecommendationSnapshot {
  client_id: string;
  age_band: AgeBand | null;
  missing_age: boolean;
  below_minimum_age: boolean;
}

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function toNumber(field: string, value: number | string | null | undefined): number {
  const raw = typeof value === "string" ? value.trim() : value;
  const parsed = raw === "" || raw === null || raw === undefined ? Number.NaN : Number(raw);

  if (!Number.isFinite(parsed)) throw new AnalyticsPayloadError(field);

  return parsed;
}

function requireText(field: string, value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw new AnalyticsPayloadError(field);

  return value;
}

function optionalText(field: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") throw new AnalyticsPayloadError(field);

  return value.trim() ? value : null;
}

function requireDate(value: string): string {
  if (!DATE.test(value)) throw new AnalyticsPayloadError("data de cálculo");

  return value;
}

function normalizeRecommendation(row: ApiProcedureRecommendation): ProcedureRecommendation {
  return {
    procedure_id: requireText("identificador do procedimento", row.procedure_id),
    procedure_name: requireText("nome do procedimento", row.procedure_name),
    propensity_score: toNumber("propensão", row.propensity_score),
    evidence: {
      share_percent: toNumber("percentual da evidência", row.evidence?.share_percent),
      sample_size: toNumber("tamanho da amostra", row.evidence?.sample_size),
      summary: requireText("resumo da evidência", row.evidence?.summary),
    },
  };
}

function normalizeRecommendations(
  rows: ApiProcedureRecommendation[] | null,
): ProcedureRecommendation[] {
  if (rows === null || rows === undefined) return [];
  if (!Array.isArray(rows)) throw new AnalyticsPayloadError("recomendações");

  return rows
    .map(normalizeRecommendation)
    .sort((a, b) => b.propensity_score - a.propensity_score);
}

export function normalizeAgeBandRecommendation(
  payload: ApiAgeBandRecommendation,
): AgeBandRecommendation {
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
  payload: ApiClientRecommendation,
): ClientRecommendation {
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

export function normalizeAgeBands(bands: unknown): AgeBand[] {
  if (!Array.isArray(bands)) throw new AnalyticsPayloadError("faixas etárias");

  return bands.map((band) => requireText("faixa etária", band));
}
