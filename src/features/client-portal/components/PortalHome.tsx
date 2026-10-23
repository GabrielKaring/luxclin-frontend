"use client";

import Link from "next/link";
import { CalendarPlus, CalendarX } from "lucide-react";
import { cn } from "@/shared/lib/utils";
import {
  Button,
  CARD_FRAME,
  LuxEmptyState,
  LuxLoadFailed,
  LuxPageHeader,
  LuxRetryButton,
} from "@/shared/ui";
import { usePortalAppointments } from "../hooks/usePortalAppointments";
import { nextAppointment } from "../lib/appointments";
import { portalLoadMessage } from "../lib/unavailable";
import { NextAppointmentCard } from "./NextAppointmentCard";

const BOOKING_HREF = "/portal/booking";

function BookingButton({ label }: Readonly<{ label: string }>) {
  return (
    <Button asChild className="w-full sm:w-auto">
      <Link href={BOOKING_HREF}>
        <CalendarPlus className="size-4" />
        {label}
      </Link>
    </Button>
  );
}

function NextAppointmentSection() {
  const { data, isLoading, isError, error, isFetching, refetch } = usePortalAppointments({
    scope: "upcoming",
  });

  if (isLoading) {
    return <div className={cn(CARD_FRAME, "h-40 animate-pulse")} />;
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar seu próximo agendamento"
        message={portalLoadMessage(error)}
        action={
          <LuxRetryButton size="sm" isFetching={isFetching} onRetry={refetch} />
        }
      />
    );
  }

  const next = nextAppointment(data?.appointments ?? []);

  if (!next) {
    return (
      <LuxEmptyState
        icon={<CalendarX className="size-6" />}
        title="Você não tem agendamentos marcados"
        message="Quando você agendar um procedimento, ele aparece aqui."
        action={<BookingButton label="Agendar procedimento" />}
      />
    );
  }

  return (
    <div className="space-y-4">
      <NextAppointmentCard appointment={next} />
      <BookingButton label="Agendar outro procedimento" />
    </div>
  );
}

export function PortalHome() {
  return (
    <div>
      <LuxPageHeader
        title="Olá!"
        subtitle="Acompanhe seus agendamentos e marque novos procedimentos."
      />

      <NextAppointmentSection />
    </div>
  );
}
