"use client";

import { failureMessage, isUserRetryable } from "@/shared/lib/http-error";
import { cn } from "@/shared/lib/utils";
import {
  LuxBlockSkeleton,
  LuxRefreshFailed,
  LuxRetryButton,
  LuxStatCard,
  LuxStatCardSkeleton,
} from "@/shared/ui";
import type { RoomOccupancyToday } from "@/shared/types/room";

const GRID = "grid gap-4 md:grid-cols-2 lg:grid-cols-4";
const CARDS = [0, 1, 2, 3];

interface OccupancyQuery {
  data: RoomOccupancyToday | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
}

interface EquipmentCount {
  active: number | undefined;
  total: number | undefined;
  failed: boolean;
}

interface RoomsIndicatorsProps {
  occupancy: OccupancyQuery;
  equipment: EquipmentCount;
}

function equipmentValue({ active, total, failed }: EquipmentCount): React.ReactNode {
  if (active !== undefined && total !== undefined) return `${active} de ${total}`;
  if (failed) return "Indisponível";

  return <LuxBlockSkeleton label="Carregando" className="h-7 w-20" />;
}

export function RoomsIndicators({ occupancy, equipment }: Readonly<RoomsIndicatorsProps>) {
  const { data, error, isError, isFetching, refetch } = occupancy;

  if (!data && isError) {
    return (
      <LuxRefreshFailed
        failed
        message="Não foi possível carregar os indicadores das salas."
        detail={failureMessage(error)}
        action={
          isUserRetryable(error) ? (
            <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
          ) : undefined
        }
      />
    );
  }

  if (!data) {
    return (
      <output className={cn("block", GRID)}>
        <span className="sr-only">Carregando os indicadores das salas</span>
        {CARDS.map((card) => (
          <LuxStatCardSkeleton key={card} />
        ))}
      </output>
    );
  }

  const { rooms } = data;
  const free = rooms.filter((room) => room.in_use === null && room.maintenance === null).length;

  return (
    <div className={GRID}>
      <LuxStatCard
        label="Salas disponíveis"
        value={`${free} de ${rooms.length}`}
        sub="agora"
      />
      <LuxStatCard
        label="Ocupação hoje"
        value={data.rate === null ? "—" : `${data.rate}%`}
        sub={data.rate === null ? "Fechada hoje" : "do expediente"}
      />
      <LuxStatCard label="Equipamentos ativos" value={equipmentValue(equipment)} />
      <LuxStatCard
        label="Manutenções previstas"
        value={data.maintenance_upcoming}
        sub="próximos 30 dias"
      />
    </div>
  );
}
