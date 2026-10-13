import { BillingContactNotice } from "@/features/billing/components/BillingContactNotice";
import { PlansView } from "@/features/billing/components/PlansView";
import { requireSession } from "@/shared/lib/require-session";
import { LuxAccessUnconfirmed, LuxPageHeader, LuxProfileUnavailable } from "@/shared/ui";

export const metadata = { title: "Planos · Luxclin" };

const TITLE = "Planos";

export default async function PlansPage() {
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

  const { billing, plan } = result.user;

  if (!billing?.canManage) {
    return (
      <div>
        <LuxPageHeader title={TITLE} />
        <BillingContactNotice billing={billing} purpose="subscribe" />
      </div>
    );
  }

  return <PlansView currentPlan={plan?.code ?? null} currentInterval={plan?.interval ?? null} />;
}
