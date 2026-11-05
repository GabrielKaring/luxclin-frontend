import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientRecommendationPanel, type SelectedClient } from "./ClientRecommendationPanel";

const CLIENT_ID = "01900000-0000-7000-8000-000000000010";
const NEXT_PROCEDURE_PATH = `/api/v1/analytics/next-procedure/clients/${CLIENT_ID}`;

const propensity: FakeRoute = {
  path: `/api/v1/analytics/procedure-propensity/clients/${CLIENT_ID}`,
  body: {
    data: {
      client_id: CLIENT_ID,
      age_band: "25-34",
      missing_age: false,
      below_minimum_age: false,
      feature_date: "2026-09-27",
      feature_version: "v3",
      model_version: "age-band-popularity-0.1.0",
      low_confidence: false,
      recommendations: [
        {
          procedure_id: "p-prop",
          procedure_name: "Microagulhamento",
          propensity_score: 0.7,
          evidence: { share_percent: 70, sample_size: 30, summary: "Resumo da propensão." },
        },
      ],
    },
  },
};

function suggestion(name: string, confidence: number, windowStatus: string, dates: [string, string, string]) {
  const [from, on, to] = dates;
  return {
    procedure_id: `id-${name}`,
    procedure_name: name,
    confidence,
    lift: 1.6,
    expected_from: from,
    expected_on: on,
    expected_to: to,
    window_status: windowStatus,
    evidence: { share_percent: confidence * 100, sample_size: 24, summary: `Resumo de ${name}.` },
  };
}

const peeling = suggestion("Peeling", 0.25, "open", ["2026-09-24", "2026-10-03", "2026-10-18"]);
const botox = suggestion("Botox", 0.6, "upcoming", ["2026-11-01", "2026-11-15", "2026-11-30"]);
const laser = suggestion("Laser", 0.4, "overdue", ["2026-08-01", "2026-08-10", "2026-08-20"]);

function nextProcedure(overrides: Record<string, unknown> = {}): FakeRoute {
  return {
    path: NEXT_PROCEDURE_PATH,
    body: {
      data: {
        client_id: CLIENT_ID,
        feature_date: "2026-09-27",
        feature_version: "v3",
        model_version: "age-band-sequence-0.3.0",
        age_band: "25-34",
        missing_age: false,
        below_minimum_age: false,
        low_confidence: false,
        last_procedure: { procedure_id: "id-limpeza", procedure_name: "Limpeza de pele", days_since: 25 },
        suggestions: [peeling, botox, laser],
        ...overrides,
      },
    },
  };
}

function apiError(status: number, code: string): FakeRoute {
  return { path: NEXT_PROCEDURE_PATH, status, body: { error: true, code, message: "Mensagem qualquer." } };
}

function nextProcedureCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes(NEXT_PROCEDURE_PATH)).length;
}

function renderPanel(routes: FakeRoute[], selected: SelectedClient = { id: CLIENT_ID, name: "Ana" }) {
  const calls = mockFetch([propensity, ...routes]);
  renderWithProviders(<ClientRecommendationPanel selected={selected} onSelect={() => {}} />);
  return calls;
}

function block() {
  return screen.getByRole("region", { name: "Próximos procedimentos" });
}

async function settledBlock(text: string | RegExp) {
  const region = await screen.findByRole("region", { name: "Próximos procedimentos" });
  await within(region).findByText(text);
  return region;
}

describe("bloco de próximos procedimentos no modo cliente", () => {
  it("não aparece nem consulta a rota enquanto o paciente não é confirmado, e some quando ele não existe", async () => {
    const calls = renderPanel(
      [nextProcedure(), { path: `/api/v1/clients/${CLIENT_ID}`, status: 404, body: { code: "NOT_FOUND" } }],
      { id: CLIENT_ID, name: null },
    );

    expect(await screen.findByText("Paciente não encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Próximos procedimentos" })).not.toBeInTheDocument();
    expect(nextProcedureCalls(calls)).toBe(0);
  });

  it("mostra abaixo da propensão o último procedimento e as sugestões por confiança decrescente, com datas esperadas e selo da janela", async () => {
    renderPanel([nextProcedure()]);
    const region = await settledBlock("Resumo de Botox.");

    const propensityText = await screen.findByText("Microagulhamento");
    expect(propensityText.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    expect(region).toHaveTextContent("Limpeza de pele");
    expect(region).toHaveTextContent("há 25 dias");

    const list = within(region).getByRole("list", { name: "Procedimentos sugeridos" });
    const [first, second, third] = within(list).getAllByRole("listitem");

    expect(first).toHaveTextContent("Botox");
    expect(first).toHaveTextContent("60%");
    expect(first).toHaveTextContent("Em breve");
    expect(first).toHaveTextContent("Esperado em 15/11/2026 (entre 01/11/2026 e 30/11/2026)");

    expect(second).toHaveTextContent("Laser");
    expect(second).toHaveTextContent("40%");
    expect(second).toHaveTextContent("Atrasado");
    expect(second).toHaveTextContent("Esperado em 10/08/2026 (entre 01/08/2026 e 20/08/2026)");

    expect(third).toHaveTextContent("Peeling");
    expect(third).toHaveTextContent("25%");
    expect(third).toHaveTextContent("Janela aberta");
    expect(third).toHaveTextContent("Esperado em 03/10/2026 (entre 24/09/2026 e 18/10/2026)");

    expect(within(region).queryByText("Amostra insuficiente")).not.toBeInTheDocument();
  });

  it.each([
    ["nome ausente usa o rótulo genérico e zero dias vira hoje", null, 0, "Procedimento sem nome registrado", "(hoje)"],
    ["um dia fica no singular", "Limpeza de pele", 1, "Limpeza de pele", "(há 1 dia)"],
  ])("último procedimento: %s", async (_case, name, daysSince, expectedName, expectedDays) => {
    renderPanel([
      nextProcedure({ last_procedure: { procedure_id: "id-limpeza", procedure_name: name, days_since: daysSince } }),
    ]);
    const region = await settledBlock("Resumo de Botox.");

    expect(region).toHaveTextContent(expectedName);
    expect(region).toHaveTextContent(expectedDays);
  });

  it.each([
    ["sem histórico de procedimentos", { last_procedure: null, suggestions: [] }, "Sem histórico de procedimentos", false],
    ["abaixo da idade mínima", { below_minimum_age: true, age_band: null, suggestions: [] }, "Abaixo da idade mínima", false],
    ["sem data de nascimento", { missing_age: true, age_band: null, suggestions: [] }, "Sem data de nascimento", false],
    ["nenhuma sugestão", { suggestions: [] }, "Amostra insuficiente", false],
    ["low_confidence com sugestões", { low_confidence: true }, "Amostra insuficiente", true],
  ])("trata %s com texto próprio, não como erro", async (_case, overrides, expected, showsSuggestions) => {
    renderPanel([nextProcedure(overrides)]);
    const region = await settledBlock(expected);

    expect(within(region).queryByRole("list", { name: "Procedimentos sugeridos" }) !== null).toBe(showsSuggestions);
    expect(within(region).queryByText(/indisponível|sem permissão/i)).not.toBeInTheDocument();
    expect(within(region).queryByRole("button", { name: /tentar novamente/i })).not.toBeInTheDocument();
  });

  it.each([
    ["404 NOT_FOUND vira o estado vazio do paciente", apiError(404, "NOT_FOUND"), "Ainda não há dados de próximos procedimentos"],
    ["403 FORBIDDEN vira acesso negado", apiError(403, "FORBIDDEN"), "Sem permissão de acesso"],
  ])("%s, sem botão de tentar de novo e com a propensão preservada", async (_case, route, expected) => {
    renderPanel([route]);
    const region = await settledBlock(expected);

    expect(within(region).queryByRole("button", { name: /tentar novamente/i })).not.toBeInTheDocument();
    expect(screen.getByText("Microagulhamento")).toBeInTheDocument();
  });

  it("503 SERVICE_UNAVAILABLE vira serviço de recomendação indisponível e o botão refaz a consulta", async () => {
    const calls = renderPanel([apiError(503, "SERVICE_UNAVAILABLE")]);

    expect(
      await within(await screen.findByRole("region", { name: "Próximos procedimentos" })).findByText(
        "Serviço de recomendação indisponível",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    const before = nextProcedureCalls(calls);

    await userEvent.setup().click(within(block()).getByRole("button", { name: /tentar novamente/i }));

    await waitFor(() => expect(nextProcedureCalls(calls)).toBeGreaterThan(before));
  }, 15000);
});

describe("confirmação do paciente no modo cliente sem permissão", () => {
  it("um 403 na busca do paciente mostra o acesso negado, sem Tentar novamente e sem as recomendações", async () => {
    const calls = renderPanel(
      [nextProcedure(), { path: `/api/v1/clients/${CLIENT_ID}`, status: 403, body: { error: true, code: "FORBIDDEN", message: "Acesso negado." } }],
      { id: CLIENT_ID, name: null },
    );

    expect(await screen.findByText("Você não tem acesso a esta área.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /tentar novamente/i })).not.toBeInTheDocument();
    expect(nextProcedureCalls(calls)).toBe(0);
  });
});
