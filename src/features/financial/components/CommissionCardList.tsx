import type { ReactNode } from "react";
import { cn, formatCurrency, formatDate } from "@/shared/lib/utils";
import type { Commission } from "@/shared/types/financial";
import { CARD_FRAME, LuxEmptyState, LuxListSkeleton } from "@/shared/ui";
import { formatAgreedCommission } from "../lib/format";

interface CommissionCardListProps {
  commissions: Commission[];
  showProfessional: boolean;
  isLoading: boolean;
  filtered: boolean;
  totalLabel: string;
  totalPrice: number;
  totalAmount: number;
}

function Field({
  label,
  children,
  className,
}: Readonly<{ label: string; children: ReactNode; className?: string }>) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-neutral-600">{label}</dt>
      <dd className={cn("min-w-0 text-right", className)}>{children}</dd>
    </div>
  );
}

export function CommissionCardList({
  commissions,
  showProfessional,
  isLoading,
  filtered,
  totalLabel,
  totalPrice,
  totalAmount,
}: Readonly<CommissionCardListProps>) {
  if (isLoading) {
    return (
      <div className="md:hidden">
        <LuxListSkeleton label="Carregando as comissões" />
      </div>
    );
  }

  if (commissions.length === 0) {
    return (
      <div className={cn(CARD_FRAME, "md:hidden")}>
        <LuxEmptyState
          title={
            filtered
              ? "Nenhuma comissão deste profissional no período"
              : "Nenhuma comissão registrada neste período"
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-3 md:hidden">
      <ul
        aria-label="Comissões do período"
        className={cn(CARD_FRAME, "divide-y divide-neutral-100")}
      >
        {commissions.map((commission) => (
          <li key={commission.id} className="space-y-2 px-4 py-3.5 text-body-sm">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 font-medium">{commission.procedure_name}</p>
              <p className="lux-num shrink-0 whitespace-nowrap text-neutral-600">
                {formatDate(commission.appointment_date)}
              </p>
            </div>
            <dl className="space-y-1">
              {showProfessional && (
                <Field label="Profissional">{commission.professional_name}</Field>
              )}
              <Field label="Valor cobrado" className="lux-num">
                {formatCurrency(commission.price)}
              </Field>
              <Field label="Comissão" className="lux-num text-neutral-600">
                {formatAgreedCommission(commission.commission_type, commission.commission_value)}
              </Field>
              <Field label="Valor creditado" className="lux-num font-bold text-primary-600">
                {formatCurrency(commission.amount)}
              </Field>
            </dl>
          </li>
        ))}
      </ul>

      <div className={cn(CARD_FRAME, "space-y-1 bg-neutral-50 px-4 py-3 text-body-sm")}>
        <p className="font-semibold">{totalLabel}</p>
        <dl className="space-y-1 font-semibold">
          <Field label="Valor cobrado" className="lux-num">
            {formatCurrency(totalPrice)}
          </Field>
          <Field label="Valor creditado" className="lux-num text-primary-600">
            {formatCurrency(totalAmount)}
          </Field>
        </dl>
      </div>
    </div>
  );
}
