"use client";

import { useState } from "react";
import { Button, LuxLoadFailed } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { FinancialPayloadError } from "@/shared/lib/financial/errors";
import { throttleMessage } from "@/shared/lib/http-error";
import { CommissionsSummary } from "./CommissionsSummary";
import { CommissionsTable } from "./CommissionsTable";

interface CommissionsExtractProps {
  period: string;
  professionalId: string;
  showProfessional: boolean;
}

export function CommissionsExtract({
  period,
  professionalId,
  showProfessional,
}: Readonly<CommissionsExtractProps>) {
  const [page, setPage] = useState(1);
  const [pagedFilters, setPagedFilters] = useState({ period, professionalId });

  if (period !== pagedFilters.period || professionalId !== pagedFilters.professionalId) {
    setPagedFilters({ period, professionalId });
    setPage(1);
  }

  const { data, isPending, isFetching, isError, error, refetch } = useCommissions(
    period,
    page,
    professionalId,
  );
  const totals = useCommissionsSummary(period, professionalId);
  const clinicTotals = useCommissionsSummary(period);

  const lastPage = data?.page.last_page ?? 1;
  const filtered = Boolean(professionalId);

  return (
    <>
      {isError ? (
        <LuxLoadFailed
          message={
            error instanceof FinancialPayloadError
              ? error.message
              : (throttleMessage(error) ?? "Não foi possível carregar o extrato de comissões.")
          }
          action={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      ) : (
        <div className="space-y-4">
          <CommissionsSummary
            totals={totals}
            clinicTotals={clinicTotals}
            filtered={filtered}
          />

          <CommissionsTable
            commissions={data?.commissions ?? []}
            showProfessional={showProfessional}
            isLoading={isPending}
            filtered={filtered}
          />

          {lastPage > 1 && (
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Página {data?.page.current_page} de {lastPage} — {data?.page.total} comissões
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isFetching || page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isFetching || page >= lastPage}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Próxima
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
