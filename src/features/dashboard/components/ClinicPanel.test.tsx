import { screen, waitFor, within } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicPanel } from "./ClinicPanel";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

const KPI_LABELS = [
  "Faturamento do dia",
  "Agendamentos hoje",
  "Taxa de ocupação",
  "Confirmações pendentes",
  "Procedimentos realizados",
  "Faturamento mensal",
  "Total de comissões",
  "Faltas no mês",
  "Conflitos evitados",
];

const OPERATIONAL_ARRANGEMENT = {
  "Faturamento do dia": "ausente",
  "Agendamentos hoje": "herói",
  "Taxa de ocupação": "apoio",
  "Confirmações pendentes": "apoio",
  "Procedimentos realizados": "apoio",
  "Faturamento mensal": "ausente",
  "Total de comissões": "ausente",
  "Faltas no mês": "ausente",
  "Conflitos evitados": "ausente",
};

function kpiArrangement() {
  const more = screen.queryByRole("region", { name: "Outros indicadores" });

  return Object.fromEntries(
    KPI_LABELS.map((label) => {
      const card = screen.queryByText(label, { exact: true });
      if (!card) return [label, "ausente"];
      if (card.closest(".rounded-panel")) return [label, "herói"];
      return [label, more?.contains(card) ? "outros" : "apoio"];
    }),
  );
}

const DASHBOARD: FakeRoute = {
  path: "/api/proxy/api/v1/dashboard",
  body: {
    data: {
      today: {
        date: "2026-10-13",
        total: 5,
        by_status: { pending: 2, confirmed: 3 },
        comparison: null,
        occupancy: null,
        revenue: null,
      },
      month: { period: "2026-10", procedures_completed: 40, comparison: null },
      inactive_resources: [],
    },
  },
};

const EMPTY_ACTIVITY: FakeRoute = { path: "/api/proxy/api/v1/dashboard/activity", body: { data: [] } };
const EMPTY_AGENDA: FakeRoute = { path: "/api/proxy/api/v1/appointments?", body: { data: [] } };
const SUMMARY: FakeRoute = {
  path: "/api/proxy/api/v1/financial/summary",
  body: {
    data: {
      period: "2026-10",
      gross_revenue: "12000.00",
      total_commissions: "1800.00",
      paid_commissions: "900.00",
      open_commissions: "900.00",
      net_profit: "10200.00",
    },
  },
};
const REVENUE_DAILY: FakeRoute = {
  path: "/api/proxy/api/v1/financial/revenue-daily",
  body: { data: [{ date: "2026-10-13", revenue: "1500.00" }] },
};

const PLAN_UPGRADE = {
  status: 403,
  body: {
    error: true,
    code: "PLAN_UPGRADE_REQUIRED",
    message: "Este recurso não faz parte do plano atual da clínica.",
    module: "financial",
    required_plan: "profissional",
  },
};

const CONFLICTS_PHRASE = "horários já ocupados que a agenda recusou";
const NO_CONFLICTS_PHRASE = "A agenda avisa quando profissional, sala ou aparelho já estão ocupados";

function dashboardWithConflicts(conflictsBlocked: unknown): FakeRoute {
  const { data } = DASHBOARD.body as { data: { month: Record<string, unknown> } };

  return {
    path: DASHBOARD.path,
    body: { data: { ...data, month: { ...data.month, conflicts_blocked: conflictsBlocked } } },
  };
}

function dashboardWithNoShow(noShow: unknown): FakeRoute {
  const { data } = DASHBOARD.body as { data: { month: Record<string, unknown> } };

  return {
    path: DASHBOARD.path,
    body: { data: { ...data, month: { ...data.month, no_show: noShow } } },
  };
}

function noShowCard() {
  return screen.getByText("Faltas no mês", { exact: true }).parentElement!;
}

function renderPanel(permissions: string[], usesCommission = false) {
  return renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
      <ClinicPanel greeting="Bom dia, Emiliano" today="Terça, 13 de outubro" usesCommission={usesCommission} />
    </ClinicBillingProvider>,
    { permissions },
  );
}

describe("ClinicPanel", () => {
  it("na clínica bloqueada mostra o bloqueio com o caminho para reativar no lugar dos indicadores", async () => {
    mockFetch([
      {
        path: "/api/proxy/api/v1/dashboard",
        status: 403,
        body: {
          error: true,
          code: "CLINIC_ACCESS_BLOCKED",
          message:
            "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
          status: "blocked",
        },
      },
    ]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
        <ClinicPanel greeting="Bom dia, Emiliano" today="Terça, 13 de outubro" usesCommission={false} />
      </ClinicBillingProvider>,
      { permissions: ["financial.view-reports", "appointments.view-all"] },
    );

    expect(await screen.findByText("O acesso da clínica está bloqueado")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText("Não foi possível carregar os indicadores da clínica")).not.toBeInTheDocument();
  });

  it("com as leituras do financeiro, da agenda e da atividade fora do plano e sem o total de conflitos na resposta monta o arranjo sem financeiro e omite essas seções sem falha", async () => {
    const calls = mockFetch([
      { path: "/api/proxy/api/v1/dashboard/activity", ...PLAN_UPGRADE },
      { path: "/api/proxy/api/v1/financial/summary", ...PLAN_UPGRADE },
      { path: "/api/proxy/api/v1/financial/revenue-daily", ...PLAN_UPGRADE },
      { path: "/api/proxy/api/v1/appointments?", ...PLAN_UPGRADE },
      {
        path: "/api/proxy/api/v1/dashboard",
        body: {
          data: {
            today: {
              date: "2026-10-13",
              total: 5,
              by_status: { pending: 2, confirmed: 3 },
              comparison: null,
              occupancy: null,
              revenue: null,
            },
            month: { period: "2026-10", procedures_completed: 40, comparison: null },
            inactive_resources: [],
          },
        },
      },
    ]);

    const { client } = renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Emiliano Lucio Sales Neto" }}>
        <ClinicPanel greeting="Bom dia, Emiliano" today="Terça, 13 de outubro" usesCommission={false} />
      </ClinicBillingProvider>,
      { permissions: ["financial.view-reports", "appointments.view-all"] },
    );

    expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
    await waitFor(() => {
      const urls = calls.map((call) => call.url).join(" ");
      expect(urls).toContain("dashboard/activity");
      expect(urls).toContain("financial/summary");
      expect(urls).toContain("v1/appointments?");
    });
    await waitFor(() => expect(client.isFetching()).toBe(0));

    expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
    expect(kpiArrangement()).toEqual(OPERATIONAL_ARRANGEMENT);
    expect(screen.queryByRole("region", { name: "Outros indicadores" })).not.toBeInTheDocument();
    expect(screen.queryByText("Faturamento por dia")).not.toBeInTheDocument();
  });

  it("com o relatório financeiro saúda em destaque, faz do faturamento do dia o herói e leva os demais indicadores para Outros indicadores", async () => {
    mockFetch([EMPTY_ACTIVITY, SUMMARY, REVENUE_DAILY, EMPTY_AGENDA, DASHBOARD]);

    renderPanel(["financial.view-reports", "appointments.view-all"], true);

    expect(screen.getByRole("heading", { level: 1, name: "Bom dia, Emiliano" })).toHaveClass("text-hero");
    expect(await screen.findByText("Faturamento do dia")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Total de comissões")).toBeInTheDocument());
    expect(kpiArrangement()).toEqual({
      "Faturamento do dia": "herói",
      "Agendamentos hoje": "apoio",
      "Taxa de ocupação": "apoio",
      "Confirmações pendentes": "apoio",
      "Procedimentos realizados": "outros",
      "Faturamento mensal": "outros",
      "Total de comissões": "outros",
      "Faltas no mês": "ausente",
      "Conflitos evitados": "ausente",
    });
  });

  it("sem o relatório financeiro e sem o total de conflitos na resposta faz de agendamentos hoje o herói, apoia com procedimentos realizados e não abre Outros indicadores", async () => {
    mockFetch([EMPTY_ACTIVITY, EMPTY_AGENDA, DASHBOARD]);

    renderPanel(["appointments.view-all"]);

    expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
    expect(kpiArrangement()).toEqual(OPERATIONAL_ARRANGEMENT);
    expect(screen.queryByRole("region", { name: "Outros indicadores" })).not.toBeInTheDocument();
  });

  it("enquanto o financeiro carrega deixa o lugar do herói em esqueleto sem promover outro indicador", async () => {
    mockFetch([
      EMPTY_ACTIVITY,
      SUMMARY,
      { ...REVENUE_DAILY, body: () => new Promise(() => {}) },
      EMPTY_AGENDA,
      DASHBOARD,
    ]);

    const { container } = renderPanel(["financial.view-reports", "appointments.view-all"]);

    expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
    const heroSlots = container.querySelectorAll(".rounded-panel");
    expect(heroSlots).toHaveLength(1);
    expect(heroSlots[0]).toHaveAttribute("aria-hidden");
    expect(heroSlots[0]).toHaveTextContent("");
    expect(kpiArrangement()).toMatchObject({
      "Faturamento do dia": "ausente",
      "Agendamentos hoje": "apoio",
      "Taxa de ocupação": "apoio",
      "Confirmações pendentes": "apoio",
    });
  });

  it("com a agenda e a atividade vazias mostra as frases de dia livre", async () => {
    mockFetch([EMPTY_ACTIVITY, EMPTY_AGENDA, DASHBOARD]);

    renderPanel(["appointments.view-all"]);

    expect(
      await screen.findByRole("heading", { name: "Agenda livre nas próximas 4 horas" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Agenda sem movimentação nos últimos 7 dias" }),
    ).toBeInTheDocument();
  });

  it("marca a atividade com as iniciais da pessoa e com tile de ícone para o sistema e a equipe sem nome", async () => {
    const activity = (id: number, actor: { kind: string; name: string | null }) => ({
      id,
      occurred_at: "2026-10-13T12:00:00Z",
      action: "confirmed",
      actor,
      appointment: { id: `a${id}`, starts_at: "2026-10-13T15:00:00Z", client_name: "Maria", procedure_name: "Limpeza" },
    });
    mockFetch([
      {
        path: "/api/proxy/api/v1/dashboard/activity",
        body: {
          data: [
            activity(1, { kind: "staff", name: "Ana Souza" }),
            activity(2, { kind: "system", name: null }),
            activity(3, { kind: "staff", name: null }),
          ],
        },
      },
      EMPTY_AGENDA,
      DASHBOARD,
    ]);

    renderPanel(["appointments.view-all"]);

    const rowOf = (sentence: string) => screen.getByText(new RegExp(`^${sentence}`)).closest("li")!;
    expect(await screen.findByText(/^Ana Souza confirmou Maria/)).toBeInTheDocument();
    expect(within(rowOf("Ana Souza confirmou")).getByText("AS")).toBeInTheDocument();
    expect(rowOf("Sistema confirmou").querySelector(".lucide-settings")).not.toBeNull();
    expect(rowOf("Alguém da equipe confirmou").querySelector(".lucide-users-round")).not.toBeNull();
  });

  describe("Conflitos evitados", () => {
    it.each([
      [3, CONFLICTS_PHRASE],
      [0, NO_CONFLICTS_PHRASE],
    ])(
      "sem o relatório financeiro abre Outros indicadores só com o card, mostrando %s conflitos, o mês e a frase correspondente",
      async (conflicts, phrase) => {
        mockFetch([EMPTY_ACTIVITY, EMPTY_AGENDA, dashboardWithConflicts(conflicts)]);

        renderPanel(["appointments.view-all"]);

        const more = await screen.findByRole("region", { name: "Outros indicadores" });
        expect(kpiArrangement()).toEqual({ ...OPERATIONAL_ARRANGEMENT, "Conflitos evitados": "outros" });
        expect(within(more).getByText(String(conflicts), { exact: true })).toBeInTheDocument();
        expect(more).toHaveTextContent("outubro de 2026");
        expect(more).toHaveTextContent(phrase);
      },
    );

    it("com o relatório financeiro entra em Outros indicadores ao lado dos indicadores financeiros", async () => {
      mockFetch([EMPTY_ACTIVITY, SUMMARY, REVENUE_DAILY, EMPTY_AGENDA, dashboardWithConflicts(7)]);

      renderPanel(["financial.view-reports", "appointments.view-all"], true);

      await waitFor(() => expect(screen.getByText("Total de comissões")).toBeInTheDocument());
      expect(kpiArrangement()).toMatchObject({
        "Procedimentos realizados": "outros",
        "Faturamento mensal": "outros",
        "Total de comissões": "outros",
        "Conflitos evitados": "outros",
      });
    });

    it("com o financeiro fora do plano abre Outros indicadores só com o card", async () => {
      mockFetch([
        EMPTY_ACTIVITY,
        { path: "/api/proxy/api/v1/financial/summary", ...PLAN_UPGRADE },
        { path: "/api/proxy/api/v1/financial/revenue-daily", ...PLAN_UPGRADE },
        EMPTY_AGENDA,
        dashboardWithConflicts(2),
      ]);

      const { client } = renderPanel(["financial.view-reports", "appointments.view-all"]);

      expect(await screen.findByText("Agendamentos hoje")).toBeInTheDocument();
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
      expect(kpiArrangement()).toEqual({ ...OPERATIONAL_ARRANGEMENT, "Conflitos evitados": "outros" });
    });

    it.each([-1, "3", 2.5])(
      "com o total inválido (%p) omite o card e mantém os demais indicadores",
      async (conflicts) => {
        mockFetch([EMPTY_ACTIVITY, SUMMARY, REVENUE_DAILY, EMPTY_AGENDA, dashboardWithConflicts(conflicts)]);

        renderPanel(["financial.view-reports", "appointments.view-all"], true);

        await waitFor(() => expect(screen.getByText("Total de comissões")).toBeInTheDocument());
        expect(screen.queryByText(/Não foi possível/)).not.toBeInTheDocument();
        expect(kpiArrangement()).toMatchObject({
          "Faturamento do dia": "herói",
          "Procedimentos realizados": "outros",
          "Faturamento mensal": "outros",
          "Conflitos evitados": "ausente",
        });
      },
    );
  });

  describe("Faltas no mês", () => {
    it("sem o relatório financeiro abre Outros indicadores com a contagem, a alta das faltas como piora e o período, sem valor em reais", async () => {
      mockFetch([
        EMPTY_ACTIVITY,
        EMPTY_AGENDA,
        dashboardWithNoShow({
          count: 3,
          amount: null,
          comparison: { period: "2026-09", count: 2, amount: null, delta_percent: 50 },
        }),
      ]);

      renderPanel(["appointments.view-all"]);

      await screen.findByRole("region", { name: "Outros indicadores" });
      expect(kpiArrangement()).toEqual({ ...OPERATIONAL_ARRANGEMENT, "Faltas no mês": "outros" });
      const card = noShowCard();
      expect(within(card).getByText("3", { exact: true })).toBeInTheDocument();
      expect(within(card).getByText("+50%")).toHaveClass("text-danger-fg");
      expect(within(card).getByText("outubro de 2026 · vs. mesmo período do mês anterior")).toBeInTheDocument();
      expect(card).not.toHaveTextContent("R$");
    });

    it("com o relatório financeiro mostra quanto não entrou, o valor do mês anterior e a queda das faltas como melhora", async () => {
      mockFetch([
        EMPTY_ACTIVITY,
        SUMMARY,
        REVENUE_DAILY,
        EMPTY_AGENDA,
        dashboardWithNoShow({
          count: 4,
          amount: "320.00",
          comparison: { period: "2026-09", count: 6, amount: "1480.00", delta_percent: -33.3 },
        }),
      ]);

      renderPanel(["financial.view-reports", "appointments.view-all"], true);

      await waitFor(() => expect(screen.getByText("Total de comissões")).toBeInTheDocument());
      expect(kpiArrangement()).toMatchObject({ "Faltas no mês": "outros" });
      const card = noShowCard();
      expect(within(card).getByText("4", { exact: true })).toBeInTheDocument();
      expect(within(card).getByText("−33.3%")).toHaveClass("text-success-fg");
      expect(
        within(card).getByText(
          "outubro de 2026 · R$ 320,00 que não entraram · vs. R$ 1.480,00 no mesmo período do mês anterior",
        ),
      ).toBeInTheDocument();
    });

    it("com zero faltas nos dois meses mostra 0 e R$ 0,00, sem variação", async () => {
      mockFetch([
        EMPTY_ACTIVITY,
        SUMMARY,
        REVENUE_DAILY,
        EMPTY_AGENDA,
        dashboardWithNoShow({
          count: 0,
          amount: "0.00",
          comparison: { period: "2026-09", count: 0, amount: "0.00", delta_percent: null },
        }),
      ]);

      renderPanel(["financial.view-reports", "appointments.view-all"], true);

      await waitFor(() => expect(screen.getByText("Total de comissões")).toBeInTheDocument());
      const card = noShowCard();
      expect(within(card).getByText("0", { exact: true })).toBeInTheDocument();
      expect(
        within(card).getByText(
          "outubro de 2026 · R$ 0,00 que não entraram · vs. R$ 0,00 no mesmo período do mês anterior",
        ),
      ).toBeInTheDocument();
      expect(within(card).queryByText(/%/)).not.toBeInTheDocument();
    });

    it.each([
      ["carregando", [SUMMARY, { ...REVENUE_DAILY, body: () => new Promise(() => {}) }]],
      [
        "fora do plano",
        [
          { path: "/api/proxy/api/v1/financial/summary", ...PLAN_UPGRADE },
          { path: "/api/proxy/api/v1/financial/revenue-daily", ...PLAN_UPGRADE },
        ],
      ],
    ])("com o financeiro %s o cartão de faltas já aparece em Outros indicadores", async (_, financial) => {
      mockFetch([
        EMPTY_ACTIVITY,
        ...(financial as FakeRoute[]),
        EMPTY_AGENDA,
        dashboardWithNoShow({ count: 2, amount: null, comparison: null }),
      ]);

      renderPanel(["financial.view-reports", "appointments.view-all"], true);

      const more = await screen.findByRole("region", { name: "Outros indicadores" });
      await waitFor(() => expect(within(more).getByText("Faltas no mês")).toBeInTheDocument());
      expect(within(noShowCard()).getByText("2", { exact: true })).toBeInTheDocument();
    });
  });

  describe("atendimentos não finalizados", () => {
    const UNFINISHED: FakeRoute = {
      path: "/api/proxy/api/v1/appointments/unfinished",
      body: {
        data: [
          {
            id: "u1",
            status: "in_progress",
            starts_at: "2026-10-12T13:00:00Z",
            ends_at: "2026-10-12T13:30:00Z",
            client: { id: "c1", name: "Rita" },
            professional: { id: "p1", name: "Ana" },
            procedure: { id: "pr1", name: "Limpeza de pele", duration_minutes: 30 },
            room: { id: "r1", name: "Sala 2" },
          },
        ],
        meta: { total: 1 },
      },
    };

    it("com acesso total aos prontuários avisa os não finalizados da clínica com a profissional de cada um", async () => {
      mockFetch([EMPTY_ACTIVITY, EMPTY_AGENDA, DASHBOARD, UNFINISHED]);

      renderPanel(["appointments.view-all", "medical-records.full-access"]);

      const notice = await screen.findByRole("region", { name: "1 atendimento iniciado e não finalizado" });
      expect(within(notice).getByRole("link", { name: /Rita/ })).toHaveTextContent("Rita · Limpeza de pele · Ana");
      expect(notice).not.toHaveTextContent("Você tem");
    });

    it("sem acesso total aos prontuários, como a recepção, não consulta nem mostra os não finalizados", async () => {
      const calls = mockFetch([EMPTY_ACTIVITY, EMPTY_AGENDA, DASHBOARD, UNFINISHED]);

      renderPanel(["appointments.view-all", "appointments.check-in"]);

      await screen.findByRole("heading", { name: "Agenda livre nas próximas 4 horas" });
      expect(calls.some((call) => call.url.includes("/appointments/unfinished"))).toBe(false);
      expect(screen.queryByText(/não finalizado/)).not.toBeInTheDocument();
    });
  });
});
