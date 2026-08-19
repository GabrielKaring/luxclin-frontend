"use client";

import Link from "next/link";
import { CalendarPlus, CalendarX } from "lucide-react";
import { Button, LuxEmptyState, LuxLoadFailed } from "@/shared/ui";
import { usePortalAppointments } from "../hooks/usePortalAppointments";
import { nextAppointment } from "../lib/appointments";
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
  const { data, isLoading, isError, isFetching, refetch } = usePortalAppointments({
    scope: "upcoming",
  });

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-md border border-neutral-200 bg-white" />;
  }

  if (isError) {
    return (
      <LuxLoadFailed
        title="Não foi possível carregar seu próximo agendamento"
        message="Verifique a conexão e tente de novo."
        action={
          <Button variant="outline" size="sm" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? "Carregando…" : "Tentar novamente"}
          </Button>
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
    <div className="space-y-6">
      <div>
        <h1 className="text-h1">Olá!</h1>
        <p className="text-body-sm mt-1 text-neutral-600">
          Acompanhe seus agendamentos e marque novos procedimentos.
        </p>
      </div>

      <NextAppointmentSection />
    </div>
  );
}
