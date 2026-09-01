"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { toast } from "sonner";
import { Button, LuxPageHeader } from "@/shared/ui";
import { cn } from "@/shared/lib/utils";
import type { PortalProcedure, PortalSlot } from "@/shared/types/portalBooking";
import { useClinicTimezone } from "@/shared/providers/clinic-timezone-provider";
import { useCreatePortalAppointment, type SlotError } from "../hooks/usePortalBooking";
import { todayAtClinic } from "../lib/format";
import { ConfirmStep } from "./booking/ConfirmStep";
import { ProcedureStep } from "./booking/ProcedureStep";
import { SlotStep } from "./booking/SlotStep";

const STEPS = ["Procedimento", "Data e horário", "Confirmação"] as const;

function StepIndicator({ current }: Readonly<{ current: number }>) {
  return (
    <>
      <output className="sr-only">
        Passo {current + 1} de {STEPS.length}: {STEPS[current]}
      </output>
      <ol className="mb-6 flex gap-2" aria-label="Passos do agendamento">
        {STEPS.map((label, index) => (
          <li key={label} className="flex-1">
            <span
              aria-current={index === current ? "step" : undefined}
              className={cn(
                "text-caption block border-t-2 pt-2",
                index === current && "border-primary-600 font-semibold text-primary-800",
                index < current && "border-primary-200 text-neutral-600",
                index > current && "border-neutral-200"
              )}
            >
              {label}
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

export function BookingFlow() {
  const router = useRouter();
  const [procedure, setProcedure] = useState<PortalProcedure | null>(null);
  const [slot, setSlot] = useState<PortalSlot | null>(null);
  const timeZone = useClinicTimezone();
  const [pickedDate, setPickedDate] = useState(() => todayAtClinic(timeZone));
  const [error, setError] = useState<string | null>(null);

  const minDate = todayAtClinic(timeZone);
  const date = pickedDate < minDate ? minDate : pickedDate;

  const createAppointment = useCreatePortalAppointment();

  function currentStep(): number {
    if (slot) return 2;
    if (procedure) return 1;

    return 0;
  }

  const step = currentStep();

  function back() {
    setError(null);

    if (slot) return setSlot(null);
    if (procedure) return setProcedure(null);

    router.push("/portal");
  }

  function confirm() {
    if (!procedure || !slot) return;

    createAppointment.mutate(
      {
        procedure_id: procedure.id,
        professional_id: slot.professional.id,
        starts_at: slot.starts_at,
      },
      {
        onSuccess: () => {
          toast.success("Agendamento confirmado.");
          router.push("/portal/appointments");
        },
        onError: (mutationError: SlotError) => {
          if (mutationError.slotTaken) {
            setError(null);
            setSlot(null);
            toast.error(mutationError.message);
            return;
          }

          setError(mutationError.message);
        },
      }
    );
  }

  return (
    <div>
      <LuxPageHeader title="Agendar procedimento" />

      <Button variant="ghost" size="sm" className="mb-2 -ml-2" onClick={back}>
        <ChevronLeft className="size-4" />
        Voltar
      </Button>

      <StepIndicator current={step} />

      {!procedure && <ProcedureStep onSelect={setProcedure} />}

      {procedure && !slot && (
        <SlotStep
          procedureId={procedure.id}
          date={date}
          minDate={minDate}
          onDateChange={setPickedDate}
          onSelect={setSlot}
        />
      )}

      {procedure && slot && (
        <ConfirmStep
          procedure={procedure}
          slot={slot}
          error={error}
          pending={createAppointment.isPending}
          onConfirm={confirm}
        />
      )}
    </div>
  );
}
