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
      clinic({ today: today({ comparison: { date: "2026-10-07" }, occupancy: "x", revenue: { today: "10" } }) }),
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

describe("normalizeProfessionalDashboard", () => {
  const upcoming = {
    id: "a1",
    starts_at: "2026-10-08T13:00:00Z",
    ends_at: "2026-10-08T14:00:00Z",
    status: "confirmed",
    client: null,
    procedure: { name: "Limpeza" },
  };

  test("paciente ou procedimento ausente vira null, mas presente sem nome é recusado", () => {
    const payload = { today: today(), month: { period: "2026-10", procedures_completed: 4 } };

    expect(normalizeProfessionalDashboard({ ...payload, upcoming: [upcoming] }).upcoming[0]).toMatchObject({
      client_name: null,
      procedure_name: "Limpeza",
    });
    expect(() =>
      normalizeProfessionalDashboard({ ...payload, upcoming: [{ ...upcoming, client: { name: "" } }] }),
    ).toThrow("o nome do paciente de um atendimento");
  });
});
