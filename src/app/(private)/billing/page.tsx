import { BillingContactNotice } from "@/features/billing/components/BillingContactNotice";
import { SubscriptionView } from "@/features/billing/components/SubscriptionView";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

export const metadata = { title: "Minha assinatura · Luxclin" };

const TITLE = "Minha assinatura";

export default async function SubscriptionPage() {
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

  const { access, billing } = result.user;

  if (!billing?.canManage) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <BillingContactNotice billing={billing} purpose="manage" />
      </div>
    );
  }

  return <SubscriptionView access={access} />;
}
