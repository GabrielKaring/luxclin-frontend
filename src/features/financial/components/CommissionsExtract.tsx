"use client";

import { useState } from "react";
import { currentPeriod } from "@/shared/lib/period";
import { Button, LuxAccessDenied, LuxLoadFailed, LuxPeriodPicker } from "@/shared/ui";
import { useCommissions, useCommissionsSummary } from "../hooks/useCommissions";
import { CommissionPayloadError, isForbidden } from "../lib/errors";
import { CommissionsSummary } from "./CommissionsSummary";
import { CommissionsTable } from "./CommissionsTable";

interface CommissionsExtractProps {
  showProfessional: boolean;
}

export function CommissionsExtract({ showProfessional }: Readonly<CommissionsExtractProps>) {
  const [period, setPeriod] = useState(currentPeriod);
  const [page, setPage] = useState(1);
  const { data, isPending, isFetching, isError, error, refetch } = useCommissions(period, page);
  const totals = useCommissionsSummary(period);

  if (isError && isForbidden(error)) {
    return (
      <LuxAccessDenied
        title="Você não tem acesso ao módulo financeiro"
        message="Fale com um administrador da clínica se precisar deste acesso."
      />
    );
  }

  const changePeriod = (next: string) => {
    setPeriod(next);
    setPage(1);
  };

  const lastPage = data?.page.last_page ?? 1;

  return (
    <div className="space-y-6">
      <LuxPeriodPicker value={period} onChange={changePeriod} />

      {isError ? (
        <LuxLoadFailed
          message={
            error instanceof CommissionPayloadError
              ? error.message
              : "Não foi possível carregar o extrato de comissões."
          }
          action={<Button onClick={() => refetch()}>Tentar novamente</Button>}
        />
      ) : (
        <div className="space-y-4">
          <CommissionsSummary totals={totals} />

          <CommissionsTable
            commissions={data?.commissions ?? []}
            showProfessional={showProfessional}
            isLoading={isPending}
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
    </div>
  );
}
