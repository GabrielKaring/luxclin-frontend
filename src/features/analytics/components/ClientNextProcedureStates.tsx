import { CalendarX, History, ListOrdered, UserRoundX, Users } from "lucide-react";
import { LuxEmptyState } from "@/shared/ui";

export function NoClientNextProcedureData() {
  return (
    <LuxEmptyState
      icon={<ListOrdered className="size-6" />}
      title="Ainda não há dados de próximos procedimentos"
      message="Quando houver atendimentos suficientes na clínica, as sugestões deste paciente aparecem aqui."
    />
  );
}

export function NoProcedureHistoryState() {
  return (
    <LuxEmptyState
      icon={<History className="size-6" />}
      title="Sem histórico de procedimentos"
      message="O paciente ainda não fez nenhum procedimento nesta clínica. As sugestões aparecem depois do primeiro."
    />
  );
}

export function BelowMinimumAgeState() {
  return (
    <LuxEmptyState
      icon={<UserRoundX className="size-6" />}
      title="Abaixo da idade mínima"
      message="O paciente está abaixo da idade mínima para receber sugestões de próximos procedimentos."
    />
  );
}

export function MissingAgeState() {
  return (
    <LuxEmptyState
      icon={<CalendarX className="size-6" />}
      title="Sem data de nascimento"
      message="Cadastre a data de nascimento do paciente para ver as sugestões da coorte dele."
    />
  );
}

export function ClientInsufficientSampleState() {
  return (
    <LuxEmptyState
      icon={<Users className="size-6" />}
      title="Amostra insuficiente"
      message="Ainda há poucos casos na coorte deste paciente para indicar um próximo procedimento."
    />
  );
}
