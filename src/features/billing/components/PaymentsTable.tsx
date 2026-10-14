"use client";

import { cn, formatCurrency } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { SubscriptionPayment } from "@/shared/types/billing";
import { CARD_FRAME, LuxBadge, LuxTable, LuxTd, LuxTh, LuxTr } from "@/shared/ui";
import {
  billingDate,
  MISSING_VALUE,
  PAYMENT_REVERSAL_LABELS,
  paymentMethodLabel,
} from "../lib/format";

interface PaymentsTableProps {
  payments: readonly SubscriptionPayment[];
}

function paymentKey(payment: SubscriptionPayment, index: number): string {
  return `${payment.paidAt ?? "sem-data"}-${index}`;
}

function paidAtLabel(payment: SubscriptionPayment, timeZone: string | undefined): string {
  return billingDate(payment.paidAt, timeZone) ?? MISSING_VALUE;
}

function PaymentAmount({ payment }: Readonly<{ payment: SubscriptionPayment }>) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="lux-num">
        {payment.amountCents === null ? MISSING_VALUE : formatCurrency(payment.amountCents, true)}
      </span>
      {payment.reversal && (
        <LuxBadge variant="warning">{PAYMENT_REVERSAL_LABELS[payment.reversal]}</LuxBadge>
      )}
    </div>
  );
}

function ReceiptLink({ payment }: Readonly<{ payment: SubscriptionPayment }>) {
  if (!payment.receiptUrl) return <>{MISSING_VALUE}</>;

  return (
    <a
      href={payment.receiptUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-primary-600 underline-offset-4 hover:text-primary-800 hover:underline"
    >
      Ver recibo
    </a>
  );
}

function PaymentCardList({
  payments,
  timeZone,
}: Readonly<PaymentsTableProps & { timeZone: string | undefined }>) {
  return (
    <ul
      aria-label="Pagamentos da assinatura"
      className={cn(CARD_FRAME, "divide-y divide-neutral-100 md:hidden")}
    >
      {payments.map((payment, index) => (
        <li key={paymentKey(payment, index)} className="space-y-1 px-4 py-3.5 text-body-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{paidAtLabel(payment, timeZone)}</span>
            <PaymentAmount payment={payment} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-neutral-600">{paymentMethodLabel(payment.method)}</span>
            <ReceiptLink payment={payment} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PaymentsTable({ payments }: Readonly<PaymentsTableProps>) {
  const timeZone = useClinicTimezone();

  return (
    <section aria-labelledby="subscription-payments" className="space-y-3">
      <h2 id="subscription-payments" className="text-h2">
        Pagamentos
      </h2>

      {payments.length === 0 ? (
        <p className="text-body-sm text-neutral-600">Nenhum pagamento registrado ainda.</p>
      ) : (
        <>
          <PaymentCardList payments={payments} timeZone={timeZone} />
          <div className="hidden md:block">
            <LuxTable label="Pagamentos da assinatura">
              <thead>
                <tr>
                  <LuxTh>Data</LuxTh>
                  <LuxTh>Valor</LuxTh>
                  <LuxTh>Método</LuxTh>
                  <LuxTh>Recibo</LuxTh>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment, index) => (
                  <LuxTr key={paymentKey(payment, index)}>
                    <LuxTd>{paidAtLabel(payment, timeZone)}</LuxTd>
                    <LuxTd>
                      <PaymentAmount payment={payment} />
                    </LuxTd>
                    <LuxTd>{paymentMethodLabel(payment.method)}</LuxTd>
                    <LuxTd>
                      <ReceiptLink payment={payment} />
                    </LuxTd>
                  </LuxTr>
                ))}
              </tbody>
            </LuxTable>
          </div>
        </>
      )}
    </section>
  );
}
