import { navigateToExternal } from "@/shared/lib/navigation";
import { formatCurrency } from "@/shared/lib/utils";
import { Button } from "@/shared/ui";
import { isMonthlyToAnnual, type CurrentPlan, type PlanTarget } from "../lib/changePlan";
import { rememberCheckoutExpectation } from "../lib/checkoutExpectation";
import { planWithInterval } from "../lib/format";

interface ChangePlanPaymentProps {
  target: PlanTarget;
  current: CurrentPlan;
  checkoutUrl: string;
  amountCents: number | null;
  onDismiss: () => void;
}

export function ChangePlanPayment({
  target,
  current,
  checkoutUrl,
  amountCents,
  onDismiss,
}: Readonly<ChangePlanPaymentProps>) {
  const targetLabel = planWithInterval(target.plan, target.interval);
  const toAnnual = isMonthlyToAnnual(current, target);
  const amountLabel = toAnnual
    ? `Valor do plano ${targetLabel}:`
    : `Valor proporcional da troca para o plano ${targetLabel}:`;

  function goToPayment() {
    rememberCheckoutExpectation(target);
    navigateToExternal(checkoutUrl);
  }

  return (
    <div className="space-y-4">
      <p className="text-body text-neutral-800">
        {amountCents === null ? (
          `A troca para o plano ${targetLabel} precisa de um pagamento.`
        ) : (
          <>
            {amountLabel}{" "}
            <span className="lux-num font-semibold">{formatCurrency(amountCents, true)}</span>.
          </>
        )}
      </p>
      {toAnnual && (
        <p className="text-body-sm text-neutral-600">
          Os dias pagos que faltam da mensal são somados ao período anual.
        </p>
      )}
      <p className="text-body-sm text-neutral-600">
        Os recursos do novo plano são liberados depois que o pagamento for confirmado.
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDismiss}>
          Voltar
        </Button>
        <Button type="button" onClick={goToPayment}>
          Ir para o pagamento
        </Button>
      </div>
    </div>
  );
}
