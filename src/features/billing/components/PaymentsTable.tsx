"use client";

import { formatCurrency } from "@/shared/lib/utils";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import type { SubscriptionPayment } from "@/shared/types/billing";
import { LuxTable, LuxTd, LuxTh, LuxTr } from "@/shared/ui";
import { billingDate, MISSING_VALUE, paymentMethodLabel } from "../lib/format";

interface PaymentsTableProps {
  payments: readonly SubscriptionPayment[];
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
              <LuxTr key={`${payment.paidAt ?? "sem-data"}-${index}`}>
                <LuxTd>{billingDate(payment.paidAt, timeZone) ?? MISSING_VALUE}</LuxTd>
                <LuxTd className="lux-num">
                  {payment.amountCents === null
                    ? MISSING_VALUE
                    : formatCurrency(payment.amountCents, true)}
                </LuxTd>
                <LuxTd>{paymentMethodLabel(payment.method)}</LuxTd>
                <LuxTd>
                  {payment.receiptUrl ? (
                    <a
                      href={payment.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary-600 underline-offset-4 hover:text-primary-800 hover:underline"
                    >
                      Ver recibo
                    </a>
                  ) : (
                    MISSING_VALUE
                  )}
                </LuxTd>
              </LuxTr>
            ))}
          </tbody>
        </LuxTable>
      )}
    </section>
  );
}
