"use client";

import Link from "next/link";
import { CalendarPlus, CheckCircle2, FileText, Pencil, PlayCircle, UserX, XCircle } from "lucide-react";
import { Button } from "@/shared/ui";

interface AppointmentDetailsActionsProps {
  recordHref?: string;
  isActionable: boolean;
  showEdit: boolean;
  showConfirm: boolean;
  showReschedule: boolean;
  confirming: boolean;
  checkingIn: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  onReschedule: () => void;
  onCheckIn: () => void;
  onClose: () => void;
}

interface AppointmentDestructiveActionsProps {
  isActionable: boolean;
  showNoShow: boolean;
  onNoShow: () => void;
  onCancel: () => void;
}

export function AppointmentDetailsActions({
  recordHref,
  isActionable,
  showEdit,
  showConfirm,
  showReschedule,
  confirming,
  checkingIn,
  onEdit,
  onConfirm,
  onReschedule,
  onCheckIn,
  onClose,
}: Readonly<AppointmentDetailsActionsProps>) {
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

      {showConfirm && (
        <Button variant={isActionable ? "outline" : "default"} onClick={onConfirm} disabled={confirming}>
          <CheckCircle2 className="size-4" />
          Confirmar presença
        </Button>
      )}

      {isActionable && (
        <Button onClick={onCheckIn} disabled={checkingIn}>
          <PlayCircle className="size-4" />
          Iniciar atendimento
        </Button>
      )}

      {!isActionable && !showConfirm && (
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
      )}
    </>
  );
}

export function AppointmentDestructiveActions({
  isActionable,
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

      {isActionable && (
        <Button variant="ghost" className="text-danger-fg hover:text-danger-fg" onClick={onCancel}>
          <XCircle className="size-4" />
          Cancelar
        </Button>
      )}
    </>
  );
}
