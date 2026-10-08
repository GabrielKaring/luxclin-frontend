import {
  normalizeClosed,
  normalizeDailyRevenue,
  normalizeProcedureRevenue,
  normalizeProfessionalRevenue,
  normalizeSummary,
} from "./normalize";

const summary = {
  period: "2026-10",
  gross_revenue: "1500.50",
  total_commissions: 300,
  paid_commissions: "100",
  open_commissions: "200",
  net_profit: "1200.50",
};

describe("normalizeSummary", () => {
  test("converte valores em texto para número", () => {
    expect(normalizeSummary(summary)).toEqual({
      period: "2026-10",
      gross_revenue: 1500.5,
      total_commissions: 300,
      paid_commissions: 100,
      open_commissions: 200,
      net_profit: 1200.5,
    });
  });

  test("recusa valor em branco, nulo ou não numérico dizendo o campo, em vez de tratá-lo como zero", () => {
    for (const value of [" ", null, "abc"]) {
      expect(() => normalizeSummary({ ...summary, net_profit: value as string })).toThrow(
        "Não foi possível ler o valor de resultado líquido no extrato de comissões.",
      );
    }
  });

  test("recusa período fora de YYYY-MM com mês de 01 a 12", () => {
    expect(() => normalizeSummary({ ...summary, period: "2026-13" })).toThrow(
      "Não foi possível ler o valor de período",
    );
  });
});

describe("séries do relatório financeiro", () => {
  test("recusa data diária inexistente dizendo o lugar", () => {
    expect(() => normalizeDailyRevenue([{ date: "2026-02-32", revenue: "10" }])).toThrow(
      "Não foi possível ler o valor de data no faturamento por dia.",
    );
  });

  test("linha de procedimento sem nome é recusada; categoria em branco vira null e só is_deleted true conta como removido", () => {
    expect(
      normalizeProcedureRevenue([
        { procedure_id: "p1", name: "Limpeza", category: "  ", is_deleted: "true" as unknown as boolean, revenue: "90" },
      ]),
    ).toEqual([{ procedure_id: "p1", name: "Limpeza", category: null, is_deleted: false, revenue: 90 }]);
    expect(() => normalizeProcedureRevenue([{ procedure_id: "p1", name: " ", revenue: "90" }])).toThrow(
      "Não foi possível ler o valor de nome do procedimento no faturamento por procedimento.",
    );
  });

  test("profissional sem repasse mantém null em vez de zero, e sem identificador é recusado", () => {
    const row = { professional_id: "u1", name: "Ana", sessions: "3", gross_revenue: "300", commissions: null };

    expect(normalizeProfessionalRevenue([row])[0].commissions).toBeNull();
    expect(() => normalizeProfessionalRevenue([{ ...row, professional_id: "" }])).toThrow(
      "identificador do profissional",
    );
  });
});

describe("normalizeClosed", () => {
  test("devolve undefined, sem lançar, quando algum total do fechamento é ilegível", () => {
    expect(normalizeClosed({ total_commissions: "3", total_amount: "150.00", professionals_count: 2 })).toEqual({
      total_commissions: 3,
      total_amount: 150,
      professionals_count: 2,
    });
    expect(normalizeClosed({ total_commissions: "3", total_amount: "", professionals_count: 2 })).toBeUndefined();
  });
});
