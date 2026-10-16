import { BillingContactNotice } from "@/features/billing/components/BillingContactNotice";
import { CheckoutReturnView } from "@/features/billing/components/CheckoutReturnView";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

export const metadata = { title: "Pagamento da assinatura · Luxclin" };

const TITLE = "Pagamento da assinatura";

export default async function CheckoutReturnPage() {
  const result = await requireSession();

  if (result.status === "forbidden") {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxAccessUnconfirmed />
      </div>
    );
  }

  if (result.status === "unavailable") {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <LuxProfileUnavailable />
      </div>
    );
  }

  const { billing } = result.user;

  return (
    <div>
      <LuxPageHeader title={TITLE} />
      {billing?.canManage ? (
        <CheckoutReturnView />
      ) : (
        <BillingContactNotice billing={billing} purpose="subscribe" />
      )}
    </div>
  );
}
