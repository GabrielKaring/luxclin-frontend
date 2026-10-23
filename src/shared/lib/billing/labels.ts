import type {
  ClinicAccessStatus,
  ClinicBilling,
  PlanCode,
  PlanInterval,
  PlanModule,
} from "@/shared/types/billing";

export const PLAN_LABELS: Record<PlanCode, string> = {
  essencial: "Essencial",
  profissional: "Profissional",
  premium: "Premium",
};

export const MODULE_LABELS: Record<PlanModule, string> = {
  financial: "Financeiro e comissões",
  client_portal: "Portal do Paciente",
  predictive_analytics: "Recomendações",
};

export const INTERVAL_LABELS: Record<PlanInterval, string> = {
  monthly: "Mensal",
  annual: "Anual",
};

export const ACCESS_STATUS_LABELS: Record<ClinicAccessStatus, string> = {
  trial: "Em teste",
  trial_expired: "Teste encerrado",
  active: "Ativa",
  past_due: "Pagamento pendente",
  suspended: "Suspensa",
  canceled: "Cancelada",
  blocked: "Bloqueada",
};

export function planLabel(code: string | undefined): string | undefined {
  return code !== undefined && Object.hasOwn(PLAN_LABELS, code)
    ? PLAN_LABELS[code as PlanCode]
    : undefined;
}

const FALLBACK_CONTACT = "o responsável pela clínica";

export function billingContact(billing: ClinicBilling | null | undefined): string {
  return billing?.contactName ?? FALLBACK_CONTACT;
}
