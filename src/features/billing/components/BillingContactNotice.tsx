import { CreditCard } from "lucide-react";
import { billingContact } from "@/shared/lib/billing/labels";
import type { ClinicBilling } from "@/shared/types/billing";
import { LuxEmptyState } from "@/shared/ui";

interface BillingContactNoticeProps {
  billing: ClinicBilling | null;
}

export function BillingContactNotice({ billing }: Readonly<BillingContactNoticeProps>) {
  return (
    <LuxEmptyState
      icon={<CreditCard className="size-6" />}
      title="A assinatura é gerenciada pelo responsável"
      message={`Fale com ${billingContact(billing)} para assinar.`}
    />
  );
}
