"use client";

import Link from "next/link";
import { CalendarPlus, CheckCircle2, FileText, Pencil, PlayCircle, UserX, XCircle } from "lucide-react";
import { Button } from "@/shared/ui";

interface AppointmentDetailsActionsProps {
  recordHref?: string;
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
  recordHref,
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
      Confirmar presença
    </Button>
  );

  return (
    <>
      {recordHref && (
        <Button variant="outline" asChild>
          <Link href={recordHref}>
            <FileText className="size-4" />
            Prontuário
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
          Iniciar atendimento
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
