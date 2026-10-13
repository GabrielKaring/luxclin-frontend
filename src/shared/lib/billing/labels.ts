import type { ClinicBilling, PlanCode, PlanInterval, PlanModule } from "@/shared/types/billing";

export const PLAN_LABELS: Record<PlanCode, string> = {
  essencial: "Essencial",
  profissional: "Profissional",
  premium: "Premium",
};

export const MODULE_LABELS: Record<PlanModule, string> = {
  financial: "Financeiro e comissões",
  client_portal: "Portal do Cliente",
  predictive_analytics: "Recomendações",
};

export const INTERVAL_LABELS: Record<PlanInterval, string> = {
  monthly: "Mensal",
  annual: "Anual",
};

const FALLBACK_CONTACT = "o responsável pela clínica";

export function billingContact(billing: ClinicBilling | null | undefined): string {
  return billing?.contactName ?? FALLBACK_CONTACT;
}
