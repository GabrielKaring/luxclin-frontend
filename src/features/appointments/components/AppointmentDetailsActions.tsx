"use client";

import Link from "next/link";
import { CalendarPlus, CheckCircle2, FileText, Pencil, PlayCircle, UserX, XCircle } from "lucide-react";
import { Button } from "@/shared/ui";
import type { Appointment } from "@/shared/types/appointment";

const SESSION_LABELS: Partial<Record<Appointment["status"], string>> = {
  scheduled: "Abrir atendimento",
  confirmed: "Abrir atendimento",
  in_progress: "Continuar atendimento",
  completed: "Ver registro",
};

interface AppointmentDetailsActionsProps {
  status: Appointment["status"];
  sessionHref?: string;
  showCheckIn: boolean;
  showEdit: boolean;
  showConfirm: boolean;
  showReschedule: boolean;
  showCancel: boolean;
  showNoShow: boolean;
  confirming: boolean;
  checkingIn: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  onReschedule: () => void;
  onCheckIn: () => void;
  onNoShow: () => void;
  onCancel: () => void;
  onClose: () => void;
}

interface AppointmentDestructiveActionsProps {
  showCancel: boolean;
  showNoShow: boolean;
  onNoShow: () => void;
  onCancel: () => void;
}

export function AppointmentDetailsActions({
  status,
  sessionHref,
  showCheckIn,
  showEdit,
  showConfirm,
  showReschedule,
  showCancel,
  showNoShow,
  confirming,
  checkingIn,
  onEdit,
  onConfirm,
  onReschedule,
  onCheckIn,
  onNoShow,
  onCancel,
  onClose,
}: Readonly<AppointmentDetailsActionsProps>) {
  const confirmButton = (
    <Button variant={showCheckIn ? "outline" : "default"} onClick={onConfirm} disabled={confirming}>
      <CheckCircle2 className="size-4" />
      {confirming ? "Confirmando..." : "Confirmar presença"}
    </Button>
  );
  const sessionLabel = SESSION_LABELS[status];

  return (
    <>
      {sessionHref && sessionLabel && (
        <Button variant="outline" asChild>
          <Link href={sessionHref}>
            <FileText className="size-4" />
            {sessionLabel}
          </Link>
        </Button>
      )}

      {showReschedule && (
        <Button variant="outline" onClick={onReschedule}>
          <CalendarPlus className="size-4" />
          Reagendar paciente
        </Button>
      )}

      {showEdit && (
        <Button variant="outline" onClick={onEdit}>
          <Pencil className="size-4" />
          Editar
        </Button>
      )}

      {showConfirm && showCheckIn && confirmButton}

      <AppointmentDestructiveActions
        showCancel={showCancel}
        showNoShow={showNoShow}
        onNoShow={onNoShow}
        onCancel={onCancel}
      />

      {showCheckIn && (
        <Button onClick={onCheckIn} disabled={checkingIn}>
          <PlayCircle className="size-4" />
          {checkingIn ? "Iniciando atendimento..." : "Iniciar atendimento"}
        </Button>
      )}

      {showConfirm && !showCheckIn && confirmButton}

      {!showCheckIn && !showConfirm && <Button variant="ghost" onClick={onClose}>Fechar</Button>}
    </>
  );
}

function AppointmentDestructiveActions({
  showCancel,
  showNoShow,
  onNoShow,
  onCancel,
}: Readonly<AppointmentDestructiveActionsProps>) {
  return (
    <>
      {showNoShow && (
        <Button variant="ghost" className="text-danger-fg hover:text-danger-fg" onClick={onNoShow}>
          <UserX className="size-4" />
          Marcar falta
        </Button>
      )}

      {showCancel && (
        <Button variant="ghost" className="text-danger-fg hover:text-danger-fg" onClick={onCancel}>
          <XCircle className="size-4" />
          Cancelar agendamento
        </Button>
      )}
    </>
  );
}
