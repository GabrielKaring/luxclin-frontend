import type { ProfessionalRevenue } from "@/shared/types/financial";
import { cardMetrics, monthDelta, teamTotals } from "./metrics";

function row(sessions: number, gross_revenue: number, commissions: number | null): ProfessionalRevenue {
  return { professional_id: "p1", name: "Ana", is_deleted: false, sessions, gross_revenue, commissions };
}

describe("métricas da equipe", () => {
  test("teamTotals soma repasse nulo como zero e não tem ticket médio sem atendimento", () => {
    expect(teamTotals([row(2, 300, null), row(1, 100, 40)])).toEqual({
      sessions: 3,
      revenue: 400,
      commissions: 40,
      ticket: 400 / 3,
    });
    expect(teamTotals([]).ticket).toBeNull();
  });

  test("monthDelta não existe sem mês anterior ou com mês anterior zerado", () => {
    expect(monthDelta(150, 100)).toEqual({ label: "+50%", dir: "up" });
    expect(monthDelta(150, null)).toBeUndefined();
    expect(monthDelta(150, 0)).toBeUndefined();
  });

  test("cardMetrics mostra traço para profissional sem atendimento no mês", () => {
    expect(cardMetrics(row(0, 0, null))).toEqual({ sessions: "—", revenue: "—", commissions: "—" });
    expect(cardMetrics(undefined)).toEqual({ sessions: "—", revenue: "—", commissions: "—" });
  });
});
