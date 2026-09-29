import type { AgeBand, ClientRecommendation } from "@/shared/types/analytics";

export type RecommendationMode = "client" | "age-band";

export const RECOMMENDATION_MODES = [
  { value: "client", label: "Por paciente" },
  { value: "age-band", label: "Por faixa etária" },
] as const satisfies readonly { value: RecommendationMode; label: string }[];

export const ACCESS_DENIED_MESSAGE = "Você não tem acesso a esta área.";

export function ageBandProfileTitle(band: AgeBand): string {
  return `Perfil da faixa ${band}`;
}

export function clientProfileLabel(
  recommendation: Pick<ClientRecommendation, "age_band" | "below_minimum_age">,
): string | null {
  if (recommendation.below_minimum_age) return null;

  return recommendation.age_band
    ? ageBandProfileTitle(recommendation.age_band)
    : "Conjunto geral da clínica";
}

const SHARE_FORMAT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

export function formatSharePercent(value: number): string {
  return `${SHARE_FORMAT.format(value)}%`;
}
