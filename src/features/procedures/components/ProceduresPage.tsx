"use client";

import { useRef, useState } from "react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Input } from "@/shared/ui";
import type { Procedure } from "@/shared/types/procedure";
import { useProcedures, useDeactivateProcedure } from "../hooks/useProcedures";
import { ProcedureFormDrawer } from "./ProcedureFormDrawer";
import * as Dialog from "@radix-ui/react-dialog";

export function ProceduresPage() {
  const hydrated = useHydrated();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [showCreateDrawer, setShowCreateDrawer] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<Procedure | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data, isLoading, isError } = useProcedures(debouncedSearch, page);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 400);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <Input
          placeholder="Buscar procedimento..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm"
        />
        <Button disabled={!hydrated} onClick={() => setShowCreateDrawer(true)}>
          Novo Procedimento
        </Button>
      </div>

      {isLoading && (
        <p className="text-center text-muted-foreground py-12">Carregando...</p>
      )}
      {isError && (
        <p className="text-center text-destructive py-12">Erro ao carregar procedimentos.</p>
      )}
      {!isLoading && !isError && data?.data.length === 0 && (
        <p className="text-center text-muted-foreground py-12">Nenhum procedimento encontrado.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.data.map((procedure) => (
          <ProcedureCard
            key={procedure.id}
            procedure={procedure}
            onDeactivate={() => setDeactivateTarget(procedure)}
          />
        ))}
      </div>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Página {data.meta.current_page} de {data.meta.last_page} — {data.meta.total}{" "}
            procedimentos
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Anterior
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= data.meta.last_page}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}

      {showCreateDrawer && <ProcedureFormDrawer onClose={() => setShowCreateDrawer(false)} />}
      {deactivateTarget && (
        <ConfirmDeactivateProcedureDialog
          procedure={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}

interface ProcedureCardProps {
  procedure: Procedure;
  onDeactivate: () => void;
}

function formatCurrency(value: string) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(value)
  );
}

function ProcedureCard({ procedure, onDeactivate }: ProcedureCardProps) {
  return (
    <div className="rounded-lg border bg-card p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-base leading-tight">{procedure.name}</h3>
        {!procedure.is_active && (
          <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-400 whitespace-nowrap">
            Inativo
          </span>
        )}
      </div>
      <div className="text-sm text-muted-foreground space-y-1">
        <p>{procedure.duration_minutes} min · {formatCurrency(procedure.price)}</p>
        {procedure.description && <p className="line-clamp-2">{procedure.description}</p>}
      </div>
      {procedure.is_active && (
        <div className="mt-auto pt-2">
          <Button variant="destructive" size="sm" onClick={onDeactivate}>
            Inativar
          </Button>
        </div>
      )}
    </div>
  );
}

interface ConfirmDeactivateProcedureDialogProps {
  procedure: Procedure;
  onClose: () => void;
}

function ConfirmDeactivateProcedureDialog({
  procedure,
  onClose,
}: ConfirmDeactivateProcedureDialogProps) {
  const deactivate = useDeactivateProcedure();

  async function handleConfirm() {
    try {
      await deactivate.mutateAsync(procedure.id);
      onClose();
    } catch {
      // Error already handled by mutation onError/toast; prevents unhandled rejection.
    }
  }

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50 z-40" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-lg bg-background p-6 shadow-xl">
          <Dialog.Title className="text-lg font-semibold mb-2">Inativar Procedimento</Dialog.Title>
          <Dialog.Description className="text-sm text-muted-foreground mb-4">
            Tem certeza que deseja inativar o procedimento <strong>{procedure.name}</strong>? Esta
            ação é irreversível pela interface.
          </Dialog.Description>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={deactivate.isPending}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirm} disabled={deactivate.isPending}>
              {deactivate.isPending ? "Inativando..." : "Inativar"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
