import { can } from "@/shared/lib/can";
import { visibleNav, type NavFeatures } from "@/shared/ui";
import type { PermissionKey } from "@/shared/types/permission";
import type { SetupStepKey } from "./setupGuide";

export interface TourStep {
  target: string;
  title: string;
  description: string;
  setupKey?: SetupStepKey;
}

export const HELP_TARGET = "help";

export const MENU_TARGET = "menu";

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
  "Comece pela seção Clínica: confira os dados da clínica e salve. É de lá que a agenda tira o fuso e os horários de funcionamento.";
const SETTINGS_GENERIC = "Ajustes disponíveis para o seu perfil, como as preferências e a segurança da sua conta.";

const SETUP_KEYS: Partial<Record<TourHref, SetupStepKey>> = {
  "/settings": "clinic",
  "/professionals": "team",
  "/rooms": "rooms",
  "/procedures": "procedures",
  "/patients": "patients",
  "/appointments": "appointments",
};

function describeTeam(permissions: readonly string[] | undefined): string | false {
  if (can(permissions, "users.manage")) {
    return "Em Equipe você convida as pessoas da clínica e escolhe o papel de cada uma.";
  }

  return can(permissions, "users.view") && "Em Equipe você vê as pessoas da clínica e o papel de cada uma.";
}

function describeSettings(permissions: readonly string[] | undefined): string {
  return [
    can(permissions, "settings.view-clinic") ? SETTINGS_WITH_CLINIC : SETTINGS_GENERIC,
    describeTeam(permissions),
    can(permissions, "settings.manage-team") && "Em Permissões você define o que cada papel pode fazer.",
  ]
    .filter(Boolean)
    .join(" ");
}

function describeProfessionals(permissions: readonly string[] | undefined): string {
  const registers = can(permissions, "professionals.manage");

  return [
    registers ? "Cadastre a equipe que atende na clínica." : "Veja a equipe que atende na clínica.",
    registers &&
      can(permissions, "users.manage") &&
      "Ao cadastrar, você escolhe o papel de cada pessoa.",
    can(permissions, "settings.manage-team") &&
      "O que cada papel pode fazer se ajusta em Configurações > Permissões.",
    "Vem antes de Salas e Procedimentos porque o procedimento escolhe os profissionais habilitados.",
  ]
    .filter(Boolean)
    .join(" ");
}

function describe(href: TourHref, permissions: readonly string[] | undefined, features: NavFeatures): string {
  switch (href) {
    case "/settings":
      return describeSettings(permissions);
    case "/professionals":
      return describeProfessionals(permissions);
    case "/rooms":
      return "Cadastre as salas e os equipamentos. Vêm antes de Procedimentos porque o procedimento usa os equipamentos e pode exigir uma sala.";
    case "/procedures":
      return "Cadastre os procedimentos que a clínica oferece. Cada um amarra os passos anteriores: os profissionais habilitados, os equipamentos que usa e, se precisar, uma sala.";
    case "/patients":
      return "Cadastre e consulte os pacientes atendidos pela clínica. Vem antes da Agenda porque o agendamento escolhe um paciente já cadastrado.";
    case "/appointments":
      return can(permissions, "appointments.view-all")
        ? "Agende os atendimentos. A agenda usa tudo o que foi configurado antes: profissionais, salas, procedimentos e pacientes."
        : "Veja os seus atendimentos no dia, na semana e no mês. A agenda mostra só os agendamentos marcados com você.";
    case "/dashboard":
      return can(permissions, "dashboard.view")
        ? "Acompanhe o resumo do dia e os principais números."
        : "Veja os seus atendimentos de hoje, do que está em andamento ao que já foi concluído.";
    case "/financial":
      return features.usesCommission !== false
        ? "Acompanhe o extrato das comissões geradas pelos atendimentos."
        : "Acompanhe o faturamento gerado pelos atendimentos concluídos.";
    case "/analytics":
      return "Veja as recomendações geradas a partir dos dados da clínica.";
  }
}

const SETUP_PERMISSIONS: Partial<Record<TourHref, readonly PermissionKey[]>> = {
  "/patients": ["patients.create"],
  "/appointments": ["appointments.view-all", "appointments.create"],
};

function setupKey(href: TourHref, permissions: readonly string[] | undefined): SetupStepKey | undefined {
  const required: PermissionKey[] = ["settings.view-clinic", ...(SETUP_PERMISSIONS[href] ?? [])];
  if (!required.every((key) => can(permissions, key))) return undefined;

  return SETUP_KEYS[href];
}

const HELP_STEP: TourStep = {
  target: HELP_TARGET,
  title: "Ajuda",
  description: "Você pode refazer este tour quando quiser em Configurações > Ajuda.",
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
    return [
      {
        target: href,
        title: item.label,
        description: describe(href, permissions, features),
        setupKey: setupKey(href, permissions),
      },
    ];
  });

  return [...areaSteps, HELP_STEP];
}
