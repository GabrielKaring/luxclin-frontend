import { planLabel } from "@/shared/lib/billing/labels";
import type { PermissionMatrixModule } from "@/shared/types/permission";

export function unavailableNote(module: PermissionMatrixModule): string {
  const plan = planLabel(module.requiredPlan ?? undefined);

  return plan ? `Disponível no plano ${plan}` : "Indisponível no plano da clínica";
}
