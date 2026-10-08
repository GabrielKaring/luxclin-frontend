import { professional } from "../../../../tests/support/factories";
import { filterTeam, tabCounts } from "./filters";

const team = [
  professional({ name: "Júlia", job_title: "Biomédica esteta" }),
  professional({ name: "Bruno", council_registration: "CRM 1234" }),
  professional({ name: "Carla", specialties: [{ value: "facial", label: "Estética facial" }] }),
  professional({ name: "Diego", is_active: false, job_title: "Esteticista" }),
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
