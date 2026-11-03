"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useCheckInAppointment } from "@/shared/hooks/useCheckInAppointment";
import { useMutationErrorToast } from "@/shared/hooks/useMutationErrorToast";
import { isAppointmentGone, isStatusOutdated } from "@/shared/lib/appointments/errors";
import { sessionHref } from "../lib/myDay";

const GONE_MESSAGE = "Este atendimento não está mais na sua agenda.";

export interface StartAttendance {
  start: (id: string) => void;
  startingId: string | null;
}

export function useStartAttendance(reload: () => void, canOpenRecord: boolean): StartAttendance {
  const router = useRouter();
  const locked = useRef(false);
  const [startingId, setStartingId] = useState<string | null>(null);
  const showError = useMutationErrorToast();

  function release() {
    locked.current = false;
    setStartingId(null);
  }

  const checkIn = useCheckInAppointment({
    onError: (error) => {
      release();

      if (isAppointmentGone(error)) {
        toast.error(GONE_MESSAGE);
        reload();
        return;
      }

      showError(error);
      if (isStatusOutdated(error)) reload();
    },
  });

  function start(id: string) {
    if (locked.current) return;

    locked.current = true;
    setStartingId(id);
    checkIn.mutate(id, {
      onSuccess: () => {
        if (canOpenRecord) router.push(sessionHref(id));
        else release();
      },
    });
  }

  return { start, startingId };
}
