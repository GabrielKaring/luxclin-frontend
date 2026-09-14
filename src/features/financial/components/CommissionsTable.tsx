import { LuxEmptyState } from "@/shared/ui";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import type { Commission } from "@/shared/types/financial";
import { formatAgreedCommission } from "../lib/format";

interface CommissionsTableProps {
  commissions: Commission[];
  showProfessional: boolean;
  isLoading: boolean;
  filtered?: boolean;
}

export function CommissionsTable({
  commissions,
  showProfessional,
  isLoading,
  filtered = false,
}: Readonly<CommissionsTableProps>) {
  const columnCount = showProfessional ? 6 : 5;

  return (
    <div className="rounded-lg border border-neutral-200 bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 bg-neutral-100/50">
            <th className="px-4 py-3 text-left font-medium">Data</th>
            <th className="px-4 py-3 text-left font-medium">Procedimento</th>
            {showProfessional && (
              <th className="px-4 py-3 text-left font-medium">Profissional</th>
            )}
            <th className="px-4 py-3 text-right font-medium">Valor cobrado</th>
            <th className="px-4 py-3 text-right font-medium">Comissão</th>
            <th className="px-4 py-3 text-right font-medium">Valor creditado</th>
          </tr>
        </thead>
        <tbody>
          {isLoading && (
            <tr>
              <td colSpan={columnCount} className="px-4 py-8 text-center text-neutral-600">
                Carregando...
              </td>
            </tr>
          )}
          {!isLoading && commissions.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="p-0">
                <LuxEmptyState
                  title={
                    filtered
                      ? "Nenhuma comissão deste profissional no período"
                      : "Nenhuma comissão registrada neste período"
                  }
                />
              </td>
            </tr>
          )}
          {!isLoading &&
            commissions.map((commission) => (
              <tr key={commission.id} className="border-b border-neutral-200 last:border-0 hover:bg-neutral-100/30">
                <td className="px-4 py-3 whitespace-nowrap">
                  {formatDate(commission.appointment_date)}
                </td>
                <td className="px-4 py-3 font-medium">{commission.procedure_name}</td>
                {showProfessional && (
                  <td className="px-4 py-3 text-neutral-600">
                    {commission.professional_name}
                  </td>
                )}
                <td className="px-4 py-3 text-right lux-num">
                  {formatCurrency(commission.price)}
                </td>
                <td className="px-4 py-3 text-right lux-num text-neutral-600">
                  {formatAgreedCommission(commission.commission_type, commission.commission_value)}
                </td>
                <td className="px-4 py-3 text-right lux-num font-bold text-primary-600">
                  {formatCurrency(commission.amount)}
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
