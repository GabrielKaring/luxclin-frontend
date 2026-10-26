"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { codeMatches, failureMessage, HttpLoadError } from "@/shared/lib/http-error";
import type { Appointment } from "@/shared/types/appointment";
import { useAppointment } from "@/shared/hooks/useAppointment";

function isNotFound(error: unknown): boolean {
  return error instanceof HttpLoadError && codeMatches(error.code, "NOT_FOUND", error.status, 404);
}

function warnLinkFailure(error: unknown) {
  if (isNotFound(error)) {
    toast.warning("Agendamento não encontrado. Ele pode não existir ou ser de outra profissional.");
    return;
  }

  toast.error("Não foi possível abrir o agendamento do link.", {
    description: failureMessage(error),
  });
}

export function useAppointmentSelection(
  appointments: Appointment[],
  loaded: boolean,
  date: string,
  initialAppointmentId?: string,
) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(initialAppointmentId ?? null);
  const [openedFromLink, setOpenedFromLink] = useState(Boolean(initialAppointmentId));

  const listed = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId],
  );
  const linked = useAppointment(selectedId ?? "", {
    enabled: openedFromLink && loaded && listed === null,
  });
  const selected = listed ?? (openedFromLink ? (linked.data ?? null) : null);
  const linkError = openedFromLink && !linked.data ? linked.error : null;

  useEffect(() => {
    if (!linkError) return;

    warnLinkFailure(linkError);
    setOpenedFromLink(false);
    setSelectedId(null);
    router.replace(`/appointments?date=${date}`, { scroll: false });
  }, [linkError, router, date]);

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
