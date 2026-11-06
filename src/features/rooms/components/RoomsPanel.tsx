"use client";

import { useState } from "react";
import { DoorOpen } from "lucide-react";
import {
  Button,
  Input,
  LuxCardGridSkeleton,
  LuxConfirmDialog,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPagination,
  LuxRetryButton,
} from "@/shared/ui";
import { useSearchFilter } from "@/shared/hooks/useSearchFilter";
import { isAccessDenied } from "@/shared/lib/http-error";
import type { Room } from "@/shared/types/room";
import {
  useActivateRoom,
  useDeactivateRoom,
  useDeleteRoom,
  useRooms,
} from "../hooks/useRooms";
import { RoomCard } from "./RoomCard";
import { useRoomOccupancy } from "../hooks/useRoomOccupancy";
import { useReportAccessDenied } from "../hooks/useReportAccessDenied";
import { roomOccupancyStateFor } from "../lib/occupancy";
import { RoomFormDrawer } from "./RoomFormDrawer";

interface RoomsPanelProps {
  onCreate?: () => void;
  onAccessDenied?: (error: unknown) => void;
}

export function RoomsPanel({ onCreate, onAccessDenied }: Readonly<RoomsPanelProps>) {
  const { search, setSearch, debouncedSearch, page, setPage, clearSearch } =
    useSearchFilter();
  const [drawerRoom, setDrawerRoom] = useState<Room | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);

  const { data, error, isLoading, isError, isFetching, refetch } = useRooms(debouncedSearch, page);
  const occupancy = useRoomOccupancy();
  const occupancyOf = roomOccupancyStateFor(occupancy);
  const deactivate = useDeactivateRoom();
  const activate = useActivateRoom();
  const deleteRoom = useDeleteRoom();
  useReportAccessDenied(error, onAccessDenied);

  const togglingId = [deactivate, activate].find((mutation) => mutation.isPending)?.variables ?? null;

  function toggleActive(room: Room) {
    const mutation = room.is_active ? deactivate : activate;
    mutation.mutate(room.id);
  }

  async function confirmDelete() {
    if (!deleteTarget) return;

    try {
      await deleteRoom.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
    } catch {}
  }

  return (
    <div className="space-y-6">
      <Input
        placeholder="Buscar por nome..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />

      {isLoading && <LuxCardGridSkeleton label="Carregando salas" />}
      {isError && !isAccessDenied(error) && (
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
            variant="no-results"
            title="Nenhuma sala encontrada"
            message={`Nenhuma sala corresponde a “${debouncedSearch}”.`}
            onClearSearch={clearSearch}
          />
        ) : (
          <LuxEmptyState
            variant="first-use"
            icon={<DoorOpen />}
            title={
              onCreate
                ? "Cadastre uma sala e a agenda passa a saber o que está livre"
                : "A clínica ainda não tem salas cadastradas"
            }
            message="As salas dizem onde cada atendimento acontece."
            action={onCreate && <Button onClick={onCreate}>Nova sala</Button>}
          />
        ))}

      {!isError && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.data.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              occupancy={occupancyOf(room.id)}
              busy={room.id === togglingId}
              onToggleActive={() => toggleActive(room)}
              onEdit={() => setDrawerRoom(room)}
              onDelete={() => setDeleteTarget(room)}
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

      <LuxConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Excluir sala"
        description={
          <>
            A sala <strong>{deleteTarget?.name}</strong> sai do cadastro e não poderá mais receber
            agendamento. Os atendimentos já registrados nela são preservados. Para apenas tirá-la de
            circulação, use a chave de ativa.
          </>
        }
        confirmLabel="Excluir"
        pendingLabel="Excluindo..."
        destructive
        pending={deleteRoom.isPending}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
