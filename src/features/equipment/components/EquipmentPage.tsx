"use client";

import { useRef, useState } from "react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Input } from "@/shared/ui";
import type { Equipment } from "@/shared/types/equipment";
import { useEquipment } from "../hooks/useEquipment";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";
import { ConfirmDeactivateEquipmentDialog } from "./ConfirmDeactivateEquipmentDialog";

export function EquipmentPage() {
  const hydrated = useHydrated();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drawerEquipment, setDrawerEquipment] = useState<Equipment | "create" | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Equipment | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data, isLoading, isError } = useEquipment(debouncedSearch, page);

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
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Input
          placeholder="Buscar por nome..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm"
        />
        <Button disabled={!hydrated} onClick={() => setDrawerEquipment("create")}>
          Novo Equipamento
        </Button>
      </div>

      <div className="rounded-md border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b bg-muted/50">
              <th className="px-4 py-3 text-left font-medium">Nome</th>
              <th className="px-4 py-3 text-left font-medium">Modelo</th>
              <th className="px-4 py-3 text-left font-medium">Nº Série</th>
              <th className="px-4 py-3 text-left font-medium">Sala</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Carregando...
                </td>
              </tr>
            )}
            {isError && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-destructive">
                  Erro ao carregar equipamentos.
                </td>
              </tr>
            )}
            {!isLoading && !isError && data?.data.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  Nenhum equipamento encontrado.
                </td>
              </tr>
            )}
            {data?.data.map((eq) => (
              <tr key={eq.id} className="border-b last:border-0 hover:bg-muted/30">
                <td className="px-4 py-3 font-medium">{eq.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{eq.model ?? "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{eq.serial_number ?? "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">{eq.room?.name ?? "Portátil"}</td>
                <td className="px-4 py-3">
                  <StatusBadge isActive={eq.is_active} />
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setDrawerEquipment(eq)}>
                      Editar
                    </Button>
                    {eq.is_active && (
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => setDeactivateTarget(eq)}
                      >
                        Inativar
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Página {data.meta.current_page} de {data.meta.last_page} — {data.meta.total}{" "}
            equipamentos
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

      {drawerEquipment !== null && (
        <EquipmentFormDrawer
          equipment={drawerEquipment === "create" ? undefined : drawerEquipment}
          onClose={() => setDrawerEquipment(null)}
        />
      )}
      {deactivateTarget && (
        <ConfirmDeactivateEquipmentDialog
          equipment={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  if (isActive) {
    return (
      <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-400">
        Ativo
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-400">
      Inativo
    </span>
  );
}
