"use client";

import { useCallback } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { accessDenialCode, accessDenialMessage } from "@/shared/lib/billing/access-denial";
import { billingContact } from "@/shared/lib/billing/labels";
import { denialOwnerAction } from "@/shared/lib/billing/owner-action";
import { useClinicBilling } from "@/shared/providers/clinic-billing-provider";
import { Button } from "@/shared/ui";

export function useActionErrorToast(): (
  code: unknown,
  message: string,
  accessStatus?: unknown,
) => void {
  const billing = useClinicBilling();

  return useCallback(
    (code: unknown, message: string, accessStatus?: unknown) => {
      const denial = accessDenialCode(code);

      if (!denial) {
        toast.error(message);
        return;
      }

      const action = denialOwnerAction(denial, accessStatus);

      if (billing?.canManage) {
        toast.error(accessDenialMessage(denial), {
          action: (
            <Button asChild size="sm">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ),
        });
        return;
      }

      toast.error(accessDenialMessage(denial), {
        description: `Fale com ${billingContact(billing)} ${action.contactPurpose}.`,
      });
    },
    [billing],
  );
}
