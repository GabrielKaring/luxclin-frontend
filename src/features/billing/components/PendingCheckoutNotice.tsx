import { CreditCard } from "lucide-react";
import type { PendingCheckout } from "@/shared/types/billing";
import { Button } from "@/shared/ui";
import { rememberCheckoutExpectation } from "../lib/checkoutExpectation";
import { planWithInterval } from "../lib/format";

interface PendingCheckoutNoticeProps {
  checkout: PendingCheckout;
  upgrade: boolean;
}

export function PendingCheckoutNotice({ checkout, upgrade }: Readonly<PendingCheckoutNoticeProps>) {
  const { plan, interval } = checkout;
  const target = plan ? ` do plano ${planWithInterval(plan, interval)}` : "";

  function rememberUpgrade() {
    if (upgrade && plan && interval) rememberCheckoutExpectation({ plan, interval });
  }

  return (
    <div className="text-body-sm flex flex-wrap items-center gap-3 rounded-md border border-warning-border bg-warning-bg p-4 text-warning-fg">
      <CreditCard aria-hidden className="size-4 shrink-0" />
      <p className="flex-1">{`Há um pagamento${target} esperando para ser concluído.`}</p>
      <Button asChild size="sm">
        <a href={checkout.checkoutUrl} onClick={rememberUpgrade}>
          Continuar pagamento
        </a>
      </Button>
    </div>
  );
}
