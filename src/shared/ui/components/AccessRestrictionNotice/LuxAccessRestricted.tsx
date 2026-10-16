import { Lock, Sparkles } from "lucide-react";
import { planLabel } from "@/shared/lib/billing/labels";
import { ownerAction } from "@/shared/lib/billing/owner-action";
import type { AccessRestriction } from "@/shared/lib/http-error";
import { LuxEmptyState } from "../../primitives/lux-empty-state";

interface LuxAccessRestrictedProps {
  restriction: AccessRestriction;
  contact: string;
  action?: React.ReactNode;
}

export function LuxAccessRestricted({
  restriction,
  contact,
  action,
}: Readonly<LuxAccessRestrictedProps>) {
  if (restriction.kind === "blocked") {
    return (
      <LuxEmptyState
        icon={<Lock className="size-6" />}
        title="O acesso da clínica está bloqueado"
        message={
          action
            ? "Reative a assinatura para voltar a usar o sistema. Os dados seguem guardados."
            : `Fale com ${contact} ${ownerAction("blocked").contactPurpose}.`
        }
        action={action}
      />
    );
  }

  const plan = planLabel(restriction.requiredPlan);

  return (
    <LuxEmptyState
      icon={<Sparkles className="size-6" />}
      title={plan ? `Disponível no plano ${plan}` : "Disponível em outro plano"}
      message={
        action
          ? "Este recurso não faz parte do plano atual da clínica."
          : `Fale com ${contact} ${ownerAction("outside_plan").contactPurpose}.`
      }
      action={action}
    />
  );
}
