export interface ClinicBusinessHour {
  weekday: number;
  is_open: boolean;
  opening_time: string | null;
  closing_time: string | null;
}

export interface FlaggedForReviewDay {
  weekday: number;
  count: number;
}

/**
 * Configurações da clínica expostas por `GET/PUT /api/v1/clinic/settings`.
 *
 * A resposta ainda carrega `opening_time`/`closing_time` no nível da clínica,
 * mas essa janela única é caminho legado: a tela lê e escreve apenas a grade
 * semanal, e enviar as duas coisas juntas faria o backend varrer os mesmos
 * agendamentos duas vezes.
 */
export interface ClinicSettings {
  id: string;
  timezone: string;
  business_hours: ClinicBusinessHour[];
  flagged_for_review?: FlaggedForReviewDay[];
}
