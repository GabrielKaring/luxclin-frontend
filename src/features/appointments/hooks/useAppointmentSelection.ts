"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Appointment } from "@/shared/types/appointment";

export function useAppointmentSelection(
  appointments: Appointment[],
  loaded: boolean,
  date: string,
  initialAppointmentId?: string,
) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(initialAppointmentId ?? null);
  const [openedFromLink, setOpenedFromLink] = useState(Boolean(initialAppointmentId));

  const selected = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId],
  );

  useEffect(() => {
    if (!openedFromLink || !selectedId || !loaded || selected) return;

    toast.warning(
      "O agendamento do link não está entre os carregados. Ele pode ter sido remarcado ou cancelado.",
    );
    setOpenedFromLink(false);
    setSelectedId(null);
    router.replace(`/appointments?date=${date}`, { scroll: false });
  }, [openedFromLink, selectedId, loaded, selected, router, date]);

  function close() {
    if (openedFromLink) {
      router.replace(`/appointments?date=${date}`, { scroll: false });
      setOpenedFromLink(false);
    }

    setSelectedId(null);
  }

  function select(id: string) {
    setSelectedId(id);
  }

  return { selected, select, close };
}
