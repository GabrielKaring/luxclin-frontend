import { normalizeClinicDashboard, normalizeProfessionalDashboard } from "./normalize";

function today(overrides: Record<string, unknown> = {}) {
  return {
    date: "2026-10-08",
    total: 5,
    by_status: { pending: 2, confirmed: 3 },
    comparison: null,
    occupancy: null,
    revenue: null,
    ...overrides,
  };
}

function clinic(overrides: Record<string, unknown> = {}) {
  return {
    today: today(),
    month: { period: "2026-10", procedures_completed: 40, comparison: null },
    inactive_resources: [],
    ...overrides,
  };
}

describe("normalizeClinicDashboard", () => {
  test("pending da API conta como agendado e status ausente vale zero; status não numérico é recusado", () => {
    expect(normalizeClinicDashboard(clinic()).today.by_status).toEqual({
      scheduled: 2,
      confirmed: 3,
      in_progress: 0,
      completed: 0,
      cancelled: 0,
      no_show: 0,
    });
    expect(() =>
      normalizeClinicDashboard(clinic({ today: today({ by_status: { pending: "2" } }) })),
    ).toThrow('Não foi possível ler o total de "pending" no painel.');
  });

  test("bloco obrigatório inválido é recusado, e bloco opcional inválido vira null", () => {
    expect(() => normalizeClinicDashboard(clinic({ month: null }))).toThrow("os indicadores do mês");
    expect(() => normalizeClinicDashboard(clinic({ inactive_resources: {} }))).toThrow("os recursos desativados");

    const dashboard = normalizeClinicDashboard(
      clinic({ today: today({ comparison: { date: "2026-10-07" }, occupancy: "x", revenue: { today: "abc" } }) }),
    );
    expect(dashboard.today).toMatchObject({ comparison: null, occupancy: null, revenue: null });
  });

  test("descarta sala de ocupação sem id e marca tipo de recurso desconhecido como unknown", () => {
    const dashboard = normalizeClinicDashboard(
      clinic({
        today: today({
          occupancy: { rate: 50, rooms: [{ name: "Sem id" }, { id: "r1", name: "Sala 1", rate: 50 }] },
        }),
        inactive_resources: [{ type: "vehicle", id: "v1", name: "Van" }],
      }),
    );

    expect(dashboard.today.occupancy?.rooms.map((room) => room.id)).toEqual(["r1"]);
    expect(dashboard.inactive_resources).toEqual([{ type: "unknown", id: "v1", name: "Van" }]);
  });
});

describe("normalizeClinicDashboard: faturamento do dia", () => {
  test.each([
    ["decimal em texto", { today: "4820.00", previous: "4000.00", delta_percent: 20.5 }],
    ["número", { today: 4820, previous: 4000, delta_percent: 20.5 }],
  ])("lê o valor do dia e o anterior chegando como %s", (_, revenue) => {
    const dashboard = normalizeClinicDashboard(clinic({ today: today({ revenue }) }));

    expect(dashboard.today.revenue).toEqual({ today: 4820, previous: 4000, delta_percent: 20.5 });
  });
});

describe("normalizeClinicDashboard: faltas no mês", () => {
  const month = { period: "2026-10", procedures_completed: 40, comparison: null };

  function noShowOf(noShow: unknown) {
    return normalizeClinicDashboard(clinic({ month: { ...month, no_show: noShow } })).month.no_show;
  }

  test("lê contagem, valor e comparação com os valores em texto decimal", () => {
    expect(
      noShowOf({
        count: 4,
        amount: "320.00",
        comparison: { period: "2026-09", count: 6, amount: "480.50", delta_percent: -33.3 },
      }),
    ).toEqual({
      count: 4,
      amount: 320,
      comparison: { period: "2026-09", count: 6, amount: 480.5, delta_percent: -33.3 },
    });
  });

  test("sem permissão financeira os valores nulos continuam nulos, e comparação nula continua nula", () => {
    expect(noShowOf({ count: 2, amount: null, comparison: null })).toEqual({ count: 2, amount: null, comparison: null });
    expect(
      noShowOf({ count: 2, amount: null, comparison: { period: "2026-09", count: 1, amount: null, delta_percent: 100 } })
        ?.comparison,
    ).toEqual({ period: "2026-09", count: 1, amount: null, delta_percent: 100 });
  });

  test.each([
    ["ausente", undefined],
    ["fora de objeto", "4"],
    ["com contagem inválida", { count: "4", amount: "10.00", comparison: null }],
  ])("bloco %s vira null sem derrubar o painel", (_, noShow) => {
    expect(noShowOf(noShow)).toBeNull();
  });
});

describe("normalizeProfessionalDashboard", () => {
  const month = { period: "2026-10", procedures_completed: 4 };

  test.each([
    ["decimal em texto vira número", { commission_amount: "150.00" }, 150],
    ["null continua null", { commission_amount: null }, null],
    ["ausente vira null", {}, null],
    ["não numérico vira null", { commission_amount: "abc" }, null],
  ])("a comissão do dia: %s, sem exigir a lista de próximos atendimentos", (_, overrides, expected) => {
    const dashboard = normalizeProfessionalDashboard({ today: today(overrides), month });

    expect(dashboard.today.commission_amount).toBe(expected);
  });

  test.each([
    ["decimal em texto vira número", { commission_amount: "1250.00" }, 1250],
    ["zero continua zero", { commission_amount: "0.00" }, 0],
    ["null continua null", { commission_amount: null }, null],
    ["ausente vira null", {}, null],
  ])("a comissão do mês: %s", (_, overrides, expected) => {
    const dashboard = normalizeProfessionalDashboard({ today: today(), month: { ...month, ...overrides } });

    expect(dashboard.month.commission_amount).toBe(expected);
  });
});
