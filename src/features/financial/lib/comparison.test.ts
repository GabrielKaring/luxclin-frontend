import type { FinancialSummary } from "@/shared/types/financial";
import { commissionRate, commissionRateDelta, grossRevenueDelta } from "./comparison";

function summary(gross_revenue: number, total_commissions = 0): FinancialSummary {
  return {
    period: "2026-10",
    gross_revenue,
    total_commissions,
    paid_commissions: 0,
    open_commissions: total_commissions,
    net_profit: gross_revenue - total_commissions,
  };
}

describe("commissionRate", () => {
  test("não existe taxa sem faturamento, e a taxa tem uma casa decimal", () => {
    expect(commissionRate(summary(0, 0))).toBeNull();
    expect(commissionRate(summary(300, 100))).toBe(33.3);
  });
});

describe("variações do mês", () => {
  test("faturamento sem mês anterior não tem variação, e a queda de meio ponto arredonda para longe do zero", () => {
    expect(grossRevenueDelta(summary(100), summary(0))).toBeUndefined();
    expect(grossRevenueDelta(summary(97.5), summary(100))).toEqual({ label: "−3%", dir: "down" });
    expect(grossRevenueDelta(summary(102.5), summary(100))).toEqual({ label: "+3%", dir: "up" });
  });

  test("a taxa de comissão varia em pontos e some quando algum dos meses não tem taxa", () => {
    expect(commissionRateDelta(summary(300, 100), summary(1000, 300))).toEqual({ label: "+3,3 pt", dir: "up" });
    expect(commissionRateDelta(summary(300, 100), summary(0, 0))).toBeUndefined();
  });
});
