"use client";

import { useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  accessDenialCode,
  accessDenialMessage,
  type AccessDenialCode,
} from "@/shared/lib/billing/access-denial";
import { billingContact } from "@/shared/lib/billing/labels";
import { useClinicBilling } from "@/shared/providers/clinic-billing-provider";
import { Button } from "@/shared/ui";

function ownerActionLabel(denial: AccessDenialCode): string {
  if (denial === "PLAN_UPGRADE_REQUIRED") return "Ver planos";
  if (denial === "TRIAL_EXPIRED") return "Assinar";

  return "Ver assinatura";
}

export function useActionErrorToast(): (code: unknown, message: string) => void {
  const billing = useClinicBilling();

  return useCallback(
    (code: unknown, message: string) => {
      const denial = accessDenialCode(code);

      if (!denial) {
        toast.error(message);
        return;
      }

      const plan = denial === "PLAN_UPGRADE_REQUIRED";
      const toPlans = plan || denial === "TRIAL_EXPIRED";

      if (billing?.canManage) {
        toast.error(accessDenialMessage(denial), {
          action: (
            <Button asChild size="sm">
              <Link href={toPlans ? "/billing/plans" : "/billing"}>
                {ownerActionLabel(denial)}
              </Link>
            </Button>
          ),
        });
        return;
      }

      toast.error(accessDenialMessage(denial), {
        description: plan
          ? `Fale com ${billingContact(billing)} para mudar o plano da clínica.`
          : `Fale com ${billingContact(billing)} para regularizar a assinatura.`,
      });
    },
    [billing],
  );
}
