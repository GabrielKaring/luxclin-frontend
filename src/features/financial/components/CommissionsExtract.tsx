"use client";

import { useState } from "react";
import { Button, LuxAccessDenied, LuxLoadFailed } from "@/shared/ui";
import { useCommissions } from "../hooks/useCommissions";
import { CommissionPayloadError, isForbidden } from "../lib/errors";
import { currentPeriod } from "../lib/period";
import { CommissionsTable } from "./CommissionsTable";

interface CommissionsExtractProps {
  showProfessional: boolean;
}

export function CommissionsExtract({ showProfessional }: Readonly<CommissionsExtractProps>) {
  const [period] = useState(currentPeriod);
  const [page, setPage] = useState(1);
  const { data, isPending, isFetching, isError, error, refetch } = useCommissions(period, page);

  if (isError) {
    if (isForbidden(error)) {
      return (
        <LuxAccessDenied
          title="Você não tem acesso ao módulo financeiro"
          message="Fale com um administrador da clínica se precisar deste acesso."
        />
      );
    }

    return (
      <LuxLoadFailed
        message={
          error instanceof CommissionPayloadError
            ? error.message
            : "Não foi possível carregar o extrato de comissões."
        }
        action={<Button onClick={() => refetch()}>Tentar novamente</Button>}
      />
    );
  }

  const lastPage = data?.page.last_page ?? 1;

  return (
    <div className="space-y-4">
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
  );
}
