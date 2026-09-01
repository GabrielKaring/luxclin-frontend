import type { InactiveResource } from "@/shared/types/dashboard";
import { LuxConflictBanner } from "@/shared/ui";

const TYPE_LABELS: Record<InactiveResource["type"], string> = {
  room: "sala",
  equipment: "equipamento",
  procedure: "procedimento",
  unknown: "recurso",
};

const NAME_LIST = new Intl.ListFormat("pt-BR", { style: "long", type: "conjunction" });

interface ClinicInactiveResourcesProps {
  resources: InactiveResource[];
}

export function ClinicInactiveResources({ resources }: Readonly<ClinicInactiveResourcesProps>) {
  if (resources.length === 0) return null;

  const names = NAME_LIST.format(
    resources.map((resource) => `${resource.name} (${TYPE_LABELS[resource.type]})`),
  );

  return (
    <div className="mb-4">
      <LuxConflictBanner
        title="Recurso desativado com atendimento marcado"
        message={`Ainda há atendimento marcado para: ${names}. Reative o que estiver desativado ou remaneje os atendimentos.`}
      />
    </div>
  );
}
