"use client";

import Link from "next/link";
import { CalendarPlus, CheckCircle2, FileText, Pencil, PlayCircle, UserX, XCircle } from "lucide-react";
import { Button } from "@/shared/ui";

interface AppointmentDetailsActionsProps {
  recordHref?: string;
  isActionable: boolean;
  showEdit: boolean;
  showConfirm: boolean;
  showNoShow: boolean;
  showReschedule: boolean;
  confirming: boolean;
  checkingIn: boolean;
  onEdit: () => void;
  onConfirm: () => void;
  onNoShow: () => void;
  onReschedule: () => void;
  onCheckIn: () => void;
  onCancel: () => void;
  onClose: () => void;
}

export function AppointmentDetailsActions({
  recordHref,
  isActionable,
  showEdit,
  showConfirm,
  showNoShow,
  showReschedule,
  confirming,
  checkingIn,
  onEdit,
  onConfirm,
  onNoShow,
  onReschedule,
  onCheckIn,
  onCancel,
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
        <Button variant="outline" onClick={onConfirm} disabled={confirming}>
          <CheckCircle2 className="size-4" />
          Confirmar presença
        </Button>
      )}

      {isActionable && (
        <Button variant="outline" onClick={onCheckIn} disabled={checkingIn}>
          <PlayCircle className="size-4" />
          Iniciar atendimento
        </Button>
      )}

      {showNoShow && (
        <Button variant="ghost" className="text-danger-fg hover:text-danger-fg" onClick={onNoShow}>
          <UserX className="size-4" />
          Marcar falta
        </Button>
      )}

      {isActionable ? (
        <Button variant="ghost" className="text-danger-fg hover:text-danger-fg" onClick={onCancel}>
          <XCircle className="size-4" />
          Cancelar agendamento
        </Button>
      ) : (
        <Button variant="ghost" onClick={onClose}>Fechar</Button>
      )}
    </>
  );
}
