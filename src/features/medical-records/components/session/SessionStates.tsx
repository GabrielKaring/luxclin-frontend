import Link from "next/link";
import { CalendarX2, SearchX } from "lucide-react";
import { Button, LuxAccessDenied, LuxEmptyState } from "@/shared/ui";

function BackLink({ href, label }: Readonly<{ href: string; label: string }>) {
  return (
    <Button asChild variant="outline" size="lg">
      <Link href={href}>{label}</Link>
    </Button>
  );
}

export function SessionAppointmentDenied() {
  return (
    <LuxAccessDenied message="Seu perfil não tem acesso aos agendamentos da clínica. Fale com um administrador da clínica se precisar dele." />
  );
}

export function SessionNotFound({ ownAgenda }: Readonly<{ ownAgenda: boolean }>) {
  return (
    <LuxEmptyState
      icon={<SearchX className="size-6" />}
      title="Atendimento não encontrado"
      message="Ele pode não existir ou ser de outra profissional."
      action={
        ownAgenda ? (
          <BackLink href="/dashboard" label="Voltar para o Meu dia" />
        ) : (
          <BackLink href="/appointments" label="Voltar para a Agenda" />
        )
      }
    />
  );
}

export function SessionWithoutAttendance({ agendaHref }: Readonly<{ agendaHref: string }>) {
  return (
    <LuxEmptyState
      icon={<CalendarX2 className="size-6" />}
      title="Este agendamento não teve atendimento."
      action={<BackLink href={agendaHref} label="Voltar para a Agenda" />}
    />
  );
}
