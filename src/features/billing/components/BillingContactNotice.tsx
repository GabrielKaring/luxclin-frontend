import { CreditCard } from "lucide-react";
import { billingContact } from "@/shared/lib/billing/labels";
import type { ClinicBilling } from "@/shared/types/billing";
import { LuxEmptyState } from "@/shared/ui";

const CONTACT_PURPOSES = {
  subscribe: "para assinar",
  manage: "para gerenciar a assinatura",
} as const;

interface BillingContactNoticeProps {
  billing: ClinicBilling | null;
  purpose: keyof typeof CONTACT_PURPOSES;
}

export function BillingContactNotice({ billing, purpose }: Readonly<BillingContactNoticeProps>) {
  return (
    <LuxEmptyState
      icon={<CreditCard className="size-6" />}
      title="A assinatura é gerenciada pelo responsável"
      message={`Fale com ${billingContact(billing)} ${CONTACT_PURPOSES[purpose]}.`}
    />
  );
}
