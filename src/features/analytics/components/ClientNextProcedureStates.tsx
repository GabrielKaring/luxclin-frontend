import { CalendarX, History, ListOrdered, UserRoundX, Users } from "lucide-react";
import { LuxEmptyState } from "@/shared/ui";

export function NoClientNextProcedureData() {
  return (
    <LuxEmptyState
      icon={<ListOrdered className="size-6" />}
      title="Ainda não há dados de próximos procedimentos"
      message="Quando houver atendimentos suficientes na clínica, as sugestões desta paciente aparecem aqui."
    />
  );
}

export function NoProcedureHistoryState() {
  return (
    <LuxEmptyState
      icon={<History className="size-6" />}
      title="Sem histórico de procedimentos"
      message="A paciente ainda não fez nenhum procedimento nesta clínica. As sugestões aparecem depois do primeiro."
    />
  );
}

export function BelowMinimumAgeState() {
  return (
    <LuxEmptyState
      icon={<UserRoundX className="size-6" />}
      title="Abaixo da idade mínima"
      message="A paciente está abaixo da idade mínima para receber sugestões de próximos procedimentos."
    />
  );
}

export function MissingAgeState() {
  return (
    <LuxEmptyState
      icon={<CalendarX className="size-6" />}
      title="Sem data de nascimento"
      message="Cadastre a data de nascimento da paciente para ver as sugestões da coorte dela."
    />
  );
}

export function ClientInsufficientSampleState() {
  return (
    <LuxEmptyState
      icon={<Users className="size-6" />}
      title="Amostra insuficiente"
      message="Ainda há poucos casos na coorte desta paciente para indicar um próximo procedimento."
    />
  );
}
