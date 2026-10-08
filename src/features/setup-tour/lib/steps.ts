import { can } from "@/shared/lib/can";
import { visibleNav, type NavFeatures, type NavItem } from "@/shared/ui";

export interface TourStep {
  target: string;
  title: string;
  description: string;
}

export const HELP_TARGET = "help";

const TOUR_ORDER = [
  "/settings",
  "/professionals",
  "/rooms",
  "/procedures",
  "/patients",
  "/appointments",
  "/dashboard",
  "/financial",
  "/analytics",
] as const;

type TourHref = (typeof TOUR_ORDER)[number];

const SETTINGS_WITH_CLINIC =
  "Comece pela seção Clínica: informe o fuso horário e os horários de funcionamento. Sem isso, a agenda não oferece horário.";
const SETTINGS_GENERIC = "Ajustes disponíveis para o seu perfil, como as preferências e a segurança da sua conta.";

const COMMISSION_LABEL = "Comissões";

function describe(href: TourHref, item: NavItem, permissions: readonly string[] | undefined): string {
  switch (href) {
    case "/settings":
      return can(permissions, "settings.view-clinic") ? SETTINGS_WITH_CLINIC : SETTINGS_GENERIC;
    case "/professionals":
      return "Cadastre a equipe que atende na clínica. Vem antes de Salas e Procedimentos porque o procedimento escolhe os profissionais habilitados.";
    case "/rooms":
      return "Cadastre as salas e os equipamentos. Vêm antes de Procedimentos porque o procedimento se liga a eles.";
    case "/procedures":
      return "Cadastre os procedimentos que a clínica oferece. Cada um amarra os passos anteriores: profissionais habilitados, salas e equipamentos.";
    case "/patients":
      return "Cadastre e consulte os pacientes atendidos pela clínica.";
    case "/appointments":
      return "Agende os atendimentos. A agenda usa tudo o que foi configurado antes: profissionais, salas, procedimentos e pacientes.";
    case "/dashboard":
      return "Acompanhe o resumo do dia e os principais números.";
    case "/financial":
      return item.label === COMMISSION_LABEL
        ? "Acompanhe o extrato das comissões geradas pelos atendimentos."
        : "Acompanhe o faturamento gerado pelos atendimentos concluídos.";
    case "/analytics":
      return "Veja as recomendações geradas a partir dos dados da clínica.";
  }
}

const HELP_STEP: TourStep = {
  target: HELP_TARGET,
  title: "Ajuda",
  description: "Este é o fim do tour. Reabra quando quiser por aqui.",
};

export function tourSteps(
  permissions: readonly string[] | undefined,
  features: NavFeatures = {},
): TourStep[] {
  const visible = new Map(
    visibleNav(permissions, features)
      .flatMap((group) => group.items)
      .map((item) => [item.href, item]),
  );

  const areaSteps = TOUR_ORDER.flatMap((href) => {
    const item = visible.get(href);
    if (!item) return [];
    return [{ target: href, title: item.label, description: describe(href, item, permissions) }];
  });

  return [...areaSteps, HELP_STEP];
}
