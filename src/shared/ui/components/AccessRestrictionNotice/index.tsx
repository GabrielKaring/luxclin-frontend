"use client";

import Link from "next/link";
import { billingContact } from "@/shared/lib/billing/labels";
import type { AccessRestriction } from "@/shared/lib/http-error";
import { useClinicBilling } from "@/shared/providers/clinic-billing-provider";
import { Button } from "../../primitives/button";
import { LuxAccessRestricted } from "../../primitives/lux-access-restricted";

interface AccessRestrictionNoticeProps {
  restriction: AccessRestriction;
}

export function AccessRestrictionNotice({ restriction }: Readonly<AccessRestrictionNoticeProps>) {
  const billing = useClinicBilling();
  const blocked = restriction.kind === "blocked";

  const action = billing?.canManage ? (
    <Button asChild>
      <Link href={blocked ? "/billing" : "/billing/plans"}>
        {blocked ? "Ver assinatura" : "Ver planos"}
      </Link>
    </Button>
  ) : undefined;

  return (
    <LuxAccessRestricted
      restriction={restriction}
      contact={billingContact(billing)}
      action={action}
    />
  );
}
