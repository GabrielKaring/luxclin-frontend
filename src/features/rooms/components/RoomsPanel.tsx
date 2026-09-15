"use client";

import { useRef, useState } from "react";
import { DoorOpen, SearchX } from "lucide-react";
import {
  Button,
  Input,
  LuxBadge,
  LuxCardGridSkeleton,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
} from "@/shared/ui";
import type { Room } from "@/shared/types/room";
import { useRooms } from "../hooks/useRooms";
import { RoomFormDrawer } from "./RoomFormDrawer";
import { ConfirmDeactivateRoomDialog } from "./ConfirmDeactivateRoomDialog";

export function RoomsPanel({ onCreate }: Readonly<{ onCreate: () => void }>) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [drawerRoom, setDrawerRoom] = useState<Room | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<Room | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const { data, isLoading, isError, isFetching, refetch } = useRooms(debouncedSearch, page);

  function handleSearchChange(e: React.ChangeEvent<HTMLInputElement>) {
    const value = e.target.value;
    setSearch(value);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 400);
  }

  function clearSearch() {
    clearTimeout(debounceRef.current);
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  return (
    <div className="space-y-6">
      <Input
        placeholder="Buscar por nome..."
        value={search}
        onChange={handleSearchChange}
        className="max-w-sm"
      />

      {isLoading && <LuxCardGridSkeleton label="Carregando salas" />}
      {isError && (
        <LuxLoadFailed
          title="Não foi possível carregar as salas"
          action={<LuxRetryButton isFetching={isFetching} onRetry={refetch} />}
        />
      )}

      {!isLoading &&
        !isError &&
        data?.data.length === 0 &&
        (debouncedSearch ? (
          <LuxEmptyState
            icon={<SearchX className="size-6" />}
            title="Nenhuma sala encontrada"
            message={`Nenhuma sala corresponde a “${debouncedSearch}”.`}
            action={
              <Button variant="outline" onClick={clearSearch}>
                Limpar busca
              </Button>
            }
          />
        ) : (
          <LuxEmptyState
            icon={<DoorOpen className="size-6" />}
            title="Nenhuma sala cadastrada"
            message="As salas dizem onde cada atendimento acontece, e são elas que a agenda usa para saber o que está livre."
            action={<Button onClick={onCreate}>Nova Sala</Button>}
          />
        ))}

      {!isError && (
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
      )}

      {!isError && data && data.data.length > 0 && (
        <LuxPagination
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          perPage={data.meta.per_page}
          total={data.meta.total}
          itemLabel="salas"
          busy={isFetching}
          onPageChange={setPage}
        />
      )}

      {drawerRoom && <RoomFormDrawer room={drawerRoom} onClose={() => setDrawerRoom(null)} />}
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

function RoomCard({ room, onEdit, onDeactivate }: Readonly<RoomCardProps>) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white p-5 flex flex-col gap-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-h2">{room.name}</h3>
        <StatusBadge isActive={room.is_active} />
      </div>
      <p className="text-body-sm text-neutral-600">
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

function StatusBadge({ isActive }: Readonly<{ isActive: boolean }>) {
  return (
    <LuxBadge variant={isActive ? "success" : "danger"}>
      {isActive ? "Ativa" : "Inativa"}
    </LuxBadge>
  );
}
