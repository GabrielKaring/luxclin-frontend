import type { Professional } from "@/shared/types/professional";
import { filterTeam, tabCounts } from "./filters";

function professional(id: string, overrides: Partial<Professional> = {}): Professional {
  return {
    id,
    name: id,
    email: `${id}@clinica.com`,
    is_owner: false,
    is_active: true,
    pending_activation: false,
    job_title: null,
    council_registration: null,
    specialties: [],
    procedure_ids: [],
    upcoming_appointments_count: 0,
    current_absence: null,
    next_absence: null,
    ...overrides,
  };
}

const team = [
  professional("Júlia", { job_title: "Biomédica esteta" }),
  professional("Bruno", { council_registration: "CRM 1234" }),
  professional("Carla", { specialties: [{ value: "facial", label: "Estética facial" }] }),
  professional("Diego", { is_active: false, job_title: "Esteticista" }),
];

describe("filterTeam", () => {
  test("busca sem acento e sem caixa no nome, cargo, registro e especialidade, dentro da aba", () => {
    const names = (tab: "all" | "active" | "inactive", search: string) =>
      filterTeam(team, tab, search).map((member) => member.name);

    expect(names("all", "JULIA")).toEqual(["Júlia"]);
    expect(names("all", "biomedica")).toEqual(["Júlia"]);
    expect(names("all", "crm 1234")).toEqual(["Bruno"]);
    expect(names("all", "estetic")).toEqual(["Carla", "Diego"]);
    expect(names("active", "estetic")).toEqual(["Carla"]);
    expect(names("inactive", "  ")).toEqual(["Diego"]);
  });
});

describe("tabCounts", () => {
  test("conta todos, ativos e inativos", () => {
    expect(tabCounts(team)).toEqual({ all: 4, active: 3, inactive: 1 });
  });
});
