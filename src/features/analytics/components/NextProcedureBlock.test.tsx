import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { AgeBandRecommendationPanel } from "./AgeBandRecommendationPanel";

const BAND = "25-34";
const ORIGIN_ID = "01900000-0000-7000-8000-000000000020";
const NEXT_PROCEDURE_PATH = "/api/v1/analytics/next-procedure?";
const ORIGIN_QUERY = `${NEXT_PROCEDURE_PATH}procedure_id=${ORIGIN_ID}&age_band=${BAND}`;

const ageBands: FakeRoute = { path: "/api/v1/analytics/age-bands", body: { data: [BAND] } };

const propensity: FakeRoute = {
  path: "/api/v1/analytics/procedure-propensity",
  body: {
    data: {
      age_band: BAND,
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

const proceduresPage1: FakeRoute = {
  path: "/api/v1/procedures?active=true&page=1",
  body: { data: [{ id: "p-outro", name: "Drenagem" }], meta: { last_page: 2 } },
};

const proceduresPage2: FakeRoute = {
  path: "/api/v1/procedures?active=true&page=2",
  body: { data: [{ id: ORIGIN_ID, name: "Limpeza de pele" }], meta: { last_page: 2 } },
};

function rule(name: string, confidence: number, lift: number | null) {
  return {
    procedure_id: `id-${name}`,
    procedure_name: name,
    support_count: 10,
    confidence,
    lift,
    days_p25: 21,
    days_median: 30,
    days_p75: 45,
    evidence: { share_percent: confidence * 100, sample_size: 24, summary: `Resumo de ${name}.` },
  };
}

function nextProcedure(overrides: Record<string, unknown> = {}, status = 200): FakeRoute {
  return {
    path: ORIGIN_QUERY,
    status,
    body: {
      data: {
        procedure_id: ORIGIN_ID,
        procedure_name: "Limpeza de pele",
        age_band: BAND,
        feature_date: "2026-09-27",
        feature_version: "v3",
        model_version: "age-band-sequence-0.3.0",
        horizon_days: 180,
        cohort_size: 24,
        low_confidence: false,
        rules: [rule("Peeling", 0.25, 1.5), rule("Botox", 0.6, null)],
        ...overrides,
      },
    },
  };
}

function apiError(status: number, code: string): FakeRoute {
  return { path: ORIGIN_QUERY, status, body: { error: true, code, message: "Mensagem qualquer." } };
}

function nextProcedureCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes(NEXT_PROCEDURE_PATH)).length;
}

function renderPanel(routes: FakeRoute[]) {
  const calls = mockFetch([ageBands, propensity, ...routes]);
  renderWithProviders(<AgeBandRecommendationPanel value={BAND} onValueChange={() => {}} />);
  return calls;
}

async function chooseOrigin() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("combobox", { name: "Procedimento" }));
  await user.click(await screen.findByRole("option", { name: "Limpeza de pele" }));
  return user;
}

function block() {
  return screen.getByRole("region", { name: "Próximos procedimentos" });
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

describe("bloco de próximos procedimentos no modo faixa etária", () => {
  it("aparece abaixo da propensão com prompt, sem consultar a rota, e oferece ativos de todas as páginas", async () => {
    const calls = renderPanel([proceduresPage1, proceduresPage2, nextProcedure()]);

    const propensityText = await screen.findByText("Microagulhamento");
    const region = await screen.findByRole("region", { name: "Próximos procedimentos" });
    expect(propensityText.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await within(region).findByText("Escolha um procedimento")).toBeInTheDocument();
    expect(nextProcedureCalls(calls)).toBe(0);

    await chooseOrigin();

    expect(await within(block()).findByText("Resumo de Botox.")).toBeInTheDocument();
    expect(nextProcedureCalls(calls)).toBe(1);
  });

  it("lista as regras por confiança decrescente com percentual, lift só quando existe, janela em dias e evidência", async () => {
    renderPanel([proceduresPage1, proceduresPage2, nextProcedure()]);
    await chooseOrigin();

    const list = await within(block()).findByRole("list", { name: "Procedimentos seguintes" });
    const [first, second] = within(list).getAllByRole("listitem");

    expect(first).toHaveTextContent("Botox");
    expect(first).toHaveTextContent("60%");
    expect(first).not.toHaveTextContent(/lift/i);
    expect(first).toHaveTextContent("Resumo de Botox.");
    expect(second).toHaveTextContent("Peeling");
    expect(second).toHaveTextContent("25%");
    expect(second).toHaveTextContent(/lift 1,5/i);
    expect(second).toHaveTextContent(/21 a 45 dias/);
    expect(second).toHaveTextContent(/mediana de 30 dias/);

    expect(block()).toHaveTextContent("Depois de Limpeza de pele");
    expect(block()).toHaveTextContent("27/09/2026");
    expect(within(block()).queryByText("Amostra insuficiente")).not.toBeInTheDocument();
    expect(within(block()).queryByText(/geral da clínica/i)).not.toBeInTheDocument();
  });

  it.each([
    ["low_confidence na faixa sem sequência, vindo do geral da clínica", { low_confidence: true, age_band: null }, true, true],
    ["coorte abaixo do piso de divulgação", { cohort_size: null }, true, false],
    ["nenhuma regra", { rules: [] }, false, false],
  ])("trata %s como amostra insuficiente, não como erro", async (_case, overrides, showsRules, clinicWide) => {
    renderPanel([proceduresPage1, proceduresPage2, nextProcedure(overrides)]);
    await chooseOrigin();

    expect(await within(block()).findByText("Amostra insuficiente")).toBeInTheDocument();
    expect(within(block()).queryByRole("list", { name: "Procedimentos seguintes" }) !== null).toBe(showsRules);
    expect(within(block()).queryByText(/geral da clínica/i) !== null).toBe(clinicWide);
    expect(within(block()).queryByText(/indisponível/i)).not.toBeInTheDocument();
  });

  it.each([
    ["404 NOT_FOUND vira estado vazio", apiError(404, "NOT_FOUND"), /ainda não há dados suficientes/i],
    ["422 VALIDATION_ERROR vira recorte não recomendável", apiError(422, "VALIDATION_ERROR"), /não recomendável/i],
    ["403 FORBIDDEN vira acesso negado", apiError(403, "FORBIDDEN"), /sem permissão de acesso/i],
  ])("%s, sem botão de tentar de novo", async (_case, route, expected) => {
    renderPanel([proceduresPage1, proceduresPage2, route]);
    await chooseOrigin();

    expect(await within(block()).findByText(expected)).toBeInTheDocument();
    expect(within(block()).queryByRole("button", { name: /tentar novamente/i })).not.toBeInTheDocument();
  });

  it("503 SERVICE_UNAVAILABLE vira serviço de recomendação indisponível e o botão refaz a consulta", async () => {
    const calls = renderPanel([proceduresPage1, proceduresPage2, apiError(503, "SERVICE_UNAVAILABLE")]);
    const user = await chooseOrigin();

    expect(
      await within(block()).findByText("Serviço de recomendação indisponível", {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    const before = nextProcedureCalls(calls);

    await user.click(within(block()).getByRole("button", { name: /tentar novamente/i }));

    await waitFor(() => expect(nextProcedureCalls(calls)).toBeGreaterThan(before));
  }, 15000);

  it.each([
    [
      "sem procedimento ativo mostra estado vazio",
      { path: "/api/v1/procedures", body: { data: [], meta: { last_page: 1 } } },
      "Nenhum procedimento ativo",
    ],
    [
      "listagem de procedimentos negada mostra acesso negado",
      { path: "/api/v1/procedures", status: 403, body: { code: "FORBIDDEN", message: "Acesso negado." } },
      "Sem permissão de acesso",
    ],
  ])("seletor: %s", async (_case, route, expected) => {
    const calls = renderPanel([route]);

    const region = await screen.findByRole("region", { name: "Próximos procedimentos" });
    expect(await within(region).findByText(expected)).toBeInTheDocument();
    expect(within(region).queryByRole("combobox", { name: "Procedimento" })).not.toBeInTheDocument();
    expect(nextProcedureCalls(calls)).toBe(0);
  });
});
