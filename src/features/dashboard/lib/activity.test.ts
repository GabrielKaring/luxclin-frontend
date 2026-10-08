import { activitySentence, normalizeDashboardActivity } from "./activity";

function entry(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    occurred_at: "2026-10-08T12:00:00Z",
    action: "confirmed",
    actor: { kind: "staff", name: "Ana" },
    appointment: { id: "a1", starts_at: "2026-10-08T15:00:00Z", client_name: "Maria", procedure_name: "Limpeza" },
    ...overrides,
  };
}

describe("normalizeDashboardActivity", () => {
  test("recusa resposta que não é lista e descarta a entrada inválida sem derrubar as outras", () => {
    expect(() => normalizeDashboardActivity({ data: [] })).toThrow("a atividade recente");

    const entries = normalizeDashboardActivity([
      entry(),
      entry({ id: "2" }),
      entry({ action: "deleted" }),
      entry({ occurred_at: "ontem" }),
    ]);
    expect(entries.map((item) => item.id)).toEqual([1]);
  });
});

describe("activitySentence", () => {
  test("nomeia o sistema, a equipe sem nome e o paciente removido", () => {
    const [named, system, unnamed] = normalizeDashboardActivity([
      entry(),
      entry({ actor: { kind: "system", name: "cron" } }),
      entry({
        action: "cancelled",
        actor: { kind: "staff", name: "  " },
        appointment: { id: "a1", starts_at: "2026-10-08T15:00:00Z", client_name: null },
      }),
    ]);

    expect(activitySentence(named)).toBe("Ana confirmou Maria");
    expect(activitySentence(system)).toBe("Sistema confirmou Maria");
    expect(activitySentence(unnamed)).toBe("Alguém da equipe cancelou Paciente removido");
  });
});
