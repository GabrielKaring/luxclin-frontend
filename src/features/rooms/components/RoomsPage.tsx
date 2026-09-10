"use client";

import { useRef, useState } from "react";
import { useHydrated } from "@/shared/hooks/useHydrated";
import { Button, Input } from "@/shared/ui";
import type { Room } from "@/shared/types/room";
import { useRooms } from "../hooks/useRooms";
import { RoomFormDrawer } from "./RoomFormDrawer";
import { ConfirmDeactivateRoomDialog } from "./ConfirmDeactivateRoomDialog";

export function RoomsPage() {
  const hydrated = useHydrated();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drawerRoom, setDrawerRoom] = useState<Room | "create" | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Room | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data, isLoading, isError } = useRooms(debouncedSearch, page);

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
          placeholder="Buscar por nome..."
          value={search}
          onChange={handleSearchChange}
          className="max-w-sm"
        />
        <Button disabled={!hydrated} onClick={() => setDrawerRoom("create")}>
          Nova Sala
        </Button>
      </div>

      {isLoading && (
        <p className="text-center text-muted-foreground py-12">Carregando...</p>
      )}
      {isError && (
        <p className="text-center text-destructive py-12">Erro ao carregar salas.</p>
      )}

      {!isLoading && !isError && data?.data.length === 0 && (
        <p className="text-center text-muted-foreground py-12">Nenhuma sala encontrada.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.data.map((room) => (
          <RoomCard
            key={room.id}
            room={room}
            onEdit={() => setDrawerRoom(room)}
            onDeactivate={() => setDeactivateTarget(room)}
          />
        ))}
      </div>

      {data && data.meta.last_page > 1 && (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Página {data.meta.current_page} de {data.meta.last_page} — {data.meta.total} salas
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

      {drawerRoom !== null && (
        <RoomFormDrawer
          room={drawerRoom === "create" ? undefined : drawerRoom}
          onClose={() => setDrawerRoom(null)}
        />
      )}
      {deactivateTarget && (
        <ConfirmDeactivateRoomDialog
          room={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
        />
      )}
    </div>
  );
}

interface RoomCardProps {
  room: Room;
  onEdit: () => void;
  onDeactivate: () => void;
}

function RoomCard({ room, onEdit, onDeactivate }: RoomCardProps) {
  return (
    <div className="rounded-lg border bg-card p-5 flex flex-col gap-3">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-base leading-tight">{room.name}</h3>
        <StatusBadge isActive={room.is_active} />
      </div>
      <p className="text-sm text-muted-foreground">
        Capacidade: {room.capacity} {room.capacity === 1 ? "pessoa" : "pessoas"}
      </p>
      <div className="flex gap-2 mt-auto pt-2">
        <Button variant="outline" size="sm" onClick={onEdit}>
          Editar
        </Button>
        {room.is_active && (
          <Button variant="destructive" size="sm" onClick={onDeactivate}>
            Inativar
          </Button>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  if (isActive) {
    return (
      <span className="inline-flex items-center rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-medium text-green-800 dark:bg-green-900/30 dark:text-green-400 whitespace-nowrap">
        Ativa
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-medium text-red-800 dark:bg-red-900/30 dark:text-red-400 whitespace-nowrap">
      Inativa
    </span>
  );
}
