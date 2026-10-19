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
  age_band: string;
}

export interface ClientRecommendation extends RecommendationSnapshot {
  client_id: string;
  age_band: string | null;
  missing_age: boolean;
  below_minimum_age: boolean;
}

export interface NextProcedureRule {
  procedure_id: string;
  procedure_name: string;
  support_count: number;
  confidence: number;
  lift: number | null;
  days_p25: number;
  days_median: number;
  days_p75: number;
  evidence: RecommendationEvidence;
}

interface NextProcedureSnapshot {
  feature_date: string;
  feature_version: string;
  model_version: string;
  low_confidence: boolean;
}

export interface NextProcedureRules extends NextProcedureSnapshot {
  procedure_id: string;
  procedure_name: string;
  age_band: string | null;
  horizon_days: number;
  cohort_size: number | null;
  rules: NextProcedureRule[];
}

export type NextProcedureWindowStatus = "upcoming" | "open" | "overdue";

export interface NextProcedureSuggestion {
  procedure_id: string;
  procedure_name: string;
  confidence: number;
  lift: number | null;
  expected_from: string;
  expected_on: string;
  expected_to: string;
  window_status: NextProcedureWindowStatus;
  evidence: RecommendationEvidence;
}

export interface LastProcedure {
  procedure_id: string;
  procedure_name: string | null;
  days_since: number;
}

export interface ClientNextProcedure extends NextProcedureSnapshot {
  client_id: string;
  age_band: string | null;
  missing_age: boolean;
  below_minimum_age: boolean;
  last_procedure: LastProcedure | null;
  suggestions: NextProcedureSuggestion[];
}
