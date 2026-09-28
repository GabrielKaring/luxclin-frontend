export type AgeBand = string;

export interface RecommendationEvidence {
  share_percent: number;
  sample_size: number;
  summary: string;
}

export interface ProcedureRecommendation {
  procedure_id: string;
  procedure_name: string;
  propensity_score: number;
  evidence: RecommendationEvidence;
}

interface RecommendationSnapshot {
  feature_date: string;
  feature_version: string;
  model_version: string;
  low_confidence: boolean;
  recommendations: ProcedureRecommendation[];
}

export interface AgeBandRecommendation extends RecommendationSnapshot {
  age_band: AgeBand;
}

export interface ClientRecommendation extends RecommendationSnapshot {
  client_id: string;
  age_band: AgeBand | null;
  missing_age: boolean;
  below_minimum_age: boolean;
}
