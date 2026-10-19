import type { Professional } from "@/shared/types/professional";

export const TEAM_TABS = ["all", "active", "inactive"] as const;

export type TeamTab = (typeof TEAM_TABS)[number];

export const TEAM_TAB_LABELS: Record<TeamTab, string> = {
  all: "Todos",
  active: "Ativos",
  inactive: "Inativos",
};

export function isTeamTab(value: string): value is TeamTab {
  return (TEAM_TABS as readonly string[]).includes(value);
}

function inTab(professional: Professional, tab: TeamTab): boolean {
  if (tab === "active") return professional.is_active;
  if (tab === "inactive") return !professional.is_active;

  return true;
}

export function tabCounts(professionals: readonly Professional[]): Record<TeamTab, number> {
  return {
    all: professionals.length,
    active: professionals.filter((professional) => inTab(professional, "active")).length,
    inactive: professionals.filter((professional) => inTab(professional, "inactive")).length,
  };
}

function normalize(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function searchableText(professional: Professional): string {
  return normalize(
    [
      professional.name,
      professional.job_title ?? "",
      professional.council_registration ?? "",
      ...professional.specialties.map((specialty) => specialty.label),
    ].join(" "),
  );
}

export function filterTeam(
  professionals: readonly Professional[],
  tab: TeamTab,
  search: string,
): Professional[] {
  const term = normalize(search.trim());

  return professionals.filter(
    (professional) =>
      inTab(professional, tab) && (term === "" || searchableText(professional).includes(term)),
  );
}
