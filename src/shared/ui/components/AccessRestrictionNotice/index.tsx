"use client";

import Link from "next/link";
import { billingContact } from "@/shared/lib/billing/labels";
import { ownerAction } from "@/shared/lib/billing/owner-action";
import type { AccessRestriction } from "@/shared/lib/http-error";
import { useClinicBilling } from "@/shared/providers/clinic-billing-provider";
import { Button } from "../../primitives/button";
import { LuxAccessRestricted } from "./LuxAccessRestricted";

interface AccessRestrictionNoticeProps {
  restriction: AccessRestriction;
}

export function AccessRestrictionNotice({ restriction }: Readonly<AccessRestrictionNoticeProps>) {
  const billing = useClinicBilling();
  const { label, href } = ownerAction(
    restriction.kind === "blocked" ? "blocked" : "outside_plan",
  );

  const action = billing?.canManage ? (
    <Button asChild>
      <Link href={href}>{label}</Link>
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
