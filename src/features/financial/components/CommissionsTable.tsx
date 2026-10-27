import { LuxEmptyState, LuxTable, LuxTableSkeleton, LuxTd, LuxTh, LuxTr } from "@/shared/ui";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import type { Commission } from "@/shared/types/financial";
import { formatAgreedCommission } from "../lib/format";
import { CommissionCardList } from "./CommissionCardList";

interface CommissionsTableProps {
  commissions: Commission[];
  showProfessional: boolean;
  isLoading: boolean;
  filtered?: boolean;
  paged?: boolean;
}

function sum(commissions: Commission[], field: "price" | "amount"): number {
  return commissions.reduce((total, commission) => total + commission[field], 0);
}

export function CommissionsTable({
  commissions,
  showProfessional,
  isLoading,
  filtered = false,
  paged = false,
}: Readonly<CommissionsTableProps>) {
  const columnCount = showProfessional ? 6 : 5;
  const totalLabel = paged ? "Total desta página" : "Total";

  return (
    <>
      <CommissionCardList
        commissions={commissions}
        showProfessional={showProfessional}
        isLoading={isLoading}
        filtered={filtered}
        totalLabel={totalLabel}
        totalPrice={sum(commissions, "price")}
        totalAmount={sum(commissions, "amount")}
      />
      <div className="hidden md:block">
        <LuxTable label="Comissões do período">
          <thead>
            <tr>
              <LuxTh>Data</LuxTh>
              <LuxTh>Procedimento</LuxTh>
              {showProfessional && <LuxTh>Profissional</LuxTh>}
              <LuxTh className="text-right">Valor cobrado</LuxTh>
              <LuxTh className="text-right">Comissão</LuxTh>
              <LuxTh className="text-right">Valor creditado</LuxTh>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <LuxTableSkeleton label="Carregando as comissões" columns={columnCount} />
            )}
            {!isLoading && commissions.length === 0 && (
              <LuxTr>
                <LuxTd colSpan={columnCount} className="p-0">
                  <LuxEmptyState
                    title={
                      filtered
                        ? "Nenhuma comissão deste profissional no período"
                        : "Nenhuma comissão registrada neste período"
                    }
                  />
                </LuxTd>
              </LuxTr>
            )}
            {!isLoading &&
              commissions.map((commission) => (
                <LuxTr key={commission.id} className="hover:bg-neutral-50">
                  <LuxTd className="whitespace-nowrap">
                    {formatDate(commission.appointment_date)}
                  </LuxTd>
                  <LuxTd className="font-medium">{commission.procedure_name}</LuxTd>
                  {showProfessional && (
                    <LuxTd className="text-neutral-600">{commission.professional_name}</LuxTd>
                  )}
                  <LuxTd className="lux-num text-right">{formatCurrency(commission.price)}</LuxTd>
                  <LuxTd className="lux-num text-right text-neutral-600">
                    {formatAgreedCommission(commission.commission_type, commission.commission_value)}
                  </LuxTd>
                  <LuxTd className="lux-num text-right font-bold text-primary-600">
                    {formatCurrency(commission.amount)}
                  </LuxTd>
                </LuxTr>
              ))}
          </tbody>
          {!isLoading && commissions.length > 0 && (
            <tfoot>
              <tr className="border-t border-neutral-200 bg-neutral-50 font-semibold">
                <th scope="row" colSpan={showProfessional ? 3 : 2} className="px-4 py-3 text-left">
                  {totalLabel}
                </th>
                <LuxTd className="lux-num text-right">
                  {formatCurrency(sum(commissions, "price"))}
                </LuxTd>
                <LuxTd />
                <LuxTd className="lux-num text-right text-primary-600">
                  {formatCurrency(sum(commissions, "amount"))}
                </LuxTd>
              </tr>
            </tfoot>
          )}
        </LuxTable>
      </div>
    </>
  );
}
