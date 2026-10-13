import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MODULE_LABELS } from "@/shared/lib/billing/labels";
import { navigateToExternal } from "@/shared/lib/navigation";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { readCheckoutExpectation, rememberCheckoutExpectation } from "../lib/checkoutExpectation";
import { PlansView } from "./PlansView";

jest.mock("../../../shared/lib/navigation", () => ({ navigateToExternal: jest.fn() }));

const CHECKOUT_PATH = "/api/proxy/api/v1/billing/checkout";
const CHECKOUT_URL = "https://app.abacatepay.com/pay/bill_123";

const PLANS_ROUTE = {
  path: "/api/proxy/api/v1/billing/plans",
  body: {
    data: [
      {
        code: "essencial",
        name: "Essencial",
        modules: [],
        recommended: true,
        prices: [
          { interval: "monthly", amount_cents: 14700 },
          { interval: "annual", amount_cents: 139900 },
        ],
      },
      {
        code: "profissional",
        name: "Profissional",
        modules: ["financial", "client_portal"],
        recommended: false,
        prices: [
          { interval: "monthly", amount_cents: 24700 },
          { interval: "annual", amount_cents: 229900 },
        ],
      },
    ],
  },
};

function renderPlans() {
  return renderWithProviders(<PlansView currentPlan={null} currentInterval={null} />);
}

function planCard(name: string) {
  return screen.findByRole("article", { name: new RegExp(name) });
}

function checkoutBodies() {
  return jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([url, init]) => String(url) === CHECKOUT_PATH && init?.method === "POST")
    .map(([, init]) => JSON.parse(String(init?.body)));
}

function subscribeButtons() {
  return screen.getAllByRole("article").flatMap((card) => within(card).queryAllByRole("button"));
}

function holdCheckout() {
  const answerPlans = globalThis.fetch;
  globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === "POST" ? new Promise<Response>(() => {}) : answerPlans(input, init),
  ) as typeof fetch;
}

beforeEach(() => jest.mocked(navigateToExternal).mockReset());

afterEach(() => window.sessionStorage.clear());

describe("PlansView", () => {
  it("mostra o preço do ciclo escolhido em BRL e, no anual, os 2 meses de desconto", async () => {
    mockFetch([PLANS_ROUTE]);
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    const profissional = await planCard("Profissional");

    expect(essencial).toHaveTextContent(/R\$\s147,00\/mês/);
    expect(profissional).toHaveTextContent(/R\$\s247,00\/mês/);
    expect(screen.queryByText("2 meses de desconto")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Anual" }));

    expect(essencial).toHaveTextContent(/R\$\s1\.399,00\/ano/);
    expect(profissional).toHaveTextContent(/R\$\s2\.299,00\/ano/);
    expect(screen.getByText("2 meses de desconto")).toBeInTheDocument();
  });

  it("lista os módulos de cada plano, destaca o recomendado e mostra o Premium em breve sem botão de assinar", async () => {
    mockFetch([PLANS_ROUTE]);
    renderPlans();

    const essencial = await planCard("Essencial");
    const profissional = await planCard("Profissional");
    const premium = await planCard("Premium");

    expect(within(profissional).getByText(MODULE_LABELS.financial)).toBeInTheDocument();
    expect(within(profissional).getByText(MODULE_LABELS.client_portal)).toBeInTheDocument();
    expect(within(essencial).queryByText(MODULE_LABELS.financial)).not.toBeInTheDocument();

    expect(within(essencial).getByText("Recomendado")).toBeInTheDocument();
    expect(within(profissional).queryByText("Recomendado")).not.toBeInTheDocument();

    expect(within(premium).getByText("Em breve")).toBeInTheDocument();
    for (const label of Object.values(MODULE_LABELS)) {
      expect(within(premium).getByText(label)).toBeInTheDocument();
    }
    expect(within(premium).queryByRole("button")).not.toBeInTheDocument();
  });

  it("marca o Premium em breve como plano atual da clínica que já o tem, ainda sem botão de assinar", async () => {
    mockFetch([PLANS_ROUTE]);
    renderWithProviders(<PlansView currentPlan="premium" currentInterval={null} />);

    const premium = await planCard("Premium");

    expect(within(premium).getByText("Plano atual")).toBeInTheDocument();
    expect(screen.getAllByText("Plano atual")).toHaveLength(1);
    expect(within(premium).queryByRole("button")).not.toBeInTheDocument();
  });

  it("abre no ciclo contratado e marca o plano atual só nele", async () => {
    mockFetch([PLANS_ROUTE]);
    const user = userEvent.setup();
    renderWithProviders(<PlansView currentPlan="essencial" currentInterval="annual" />);

    const essencial = await planCard("Essencial");

    expect(essencial).toHaveTextContent(/R\$\s1\.399,00\/ano/);
    expect(within(essencial).getByText("Plano atual")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Mensal" }));

    expect(within(essencial).queryByText("Plano atual")).not.toBeInTheDocument();
  });

  it.each([
    {
      state: "carregando",
      backend: () => {
        globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
      },
      text: "Carregando planos",
    },
    {
      state: "sem plano à venda",
      backend: () => mockFetch([{ ...PLANS_ROUTE, body: { data: [] } }]),
      text: "Nenhum plano disponível agora",
    },
    {
      state: "com a lista recusada",
      backend: () => mockFetch([{ ...PLANS_ROUTE, status: 429, body: { code: "TOO_MANY_REQUESTS" } }]),
      text: "Não foi possível carregar os planos",
    },
  ])("mostra o estado $state no lugar dos cards", async ({ backend, text }) => {
    backend();
    renderPlans();

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("assina o plano no ciclo escolhido e segue para a página de pagamento sem levar a troca de plano esperada de antes", async () => {
    mockFetch([
      PLANS_ROUTE,
      { method: "POST", path: CHECKOUT_PATH, status: 201, body: { data: { checkout_url: CHECKOUT_URL } } },
    ]);
    rememberCheckoutExpectation({ plan: "essencial", interval: "monthly" });
    const user = userEvent.setup();
    renderPlans();

    const profissional = await planCard("Profissional");
    await user.click(screen.getByRole("button", { name: "Anual" }));
    await user.click(within(profissional).getByRole("button", { name: "Assinar" }));

    await waitFor(() => expect(navigateToExternal).toHaveBeenCalledWith(CHECKOUT_URL));
    expect(navigateToExternal).toHaveBeenCalledTimes(1);
    expect(checkoutBodies()).toEqual([{ plan: "profissional", interval: "annual" }]);
    expect(readCheckoutExpectation()).toBeNull();
  });

  it("trava os botões de assinar enquanto o checkout está pendente", async () => {
    mockFetch([PLANS_ROUTE]);
    holdCheckout();
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    await user.click(within(essencial).getByRole("button", { name: "Assinar" }));

    await waitFor(() => expect(checkoutBodies()).toHaveLength(1));
    expect(subscribeButtons()).toHaveLength(2);
    for (const button of subscribeButtons()) expect(button).toBeDisabled();
  });

  it("mostra o pagamento abrindo só no card do plano e do ciclo do pedido pendente", async () => {
    mockFetch([PLANS_ROUTE]);
    holdCheckout();
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    const profissional = await planCard("Profissional");
    await user.click(within(profissional).getByRole("button", { name: "Assinar" }));

    expect(await within(profissional).findByRole("button", { name: "Abrindo pagamento…" })).toBeInTheDocument();
    expect(within(essencial).getByRole("button", { name: "Assinar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Anual" }));

    expect(within(profissional).getByRole("button", { name: "Assinar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrindo pagamento…" })).not.toBeInTheDocument();
  });

  it("aponta para os dados da clínica quando o checkout recusa por falta de CNPJ", async () => {
    mockFetch([
      PLANS_ROUTE,
      {
        method: "POST",
        path: CHECKOUT_PATH,
        status: 422,
        body: { code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { document: ["A clínica precisa de CNPJ."] } },
      },
    ]);
    const user = userEvent.setup();
    renderPlans();

    const profissional = await planCard("Profissional");
    await user.click(within(profissional).getByRole("button", { name: "Assinar" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Complete o CNPJ nos dados da clínica antes de assinar");
    expect(within(alert).getByRole("link")).toHaveAttribute("href", "/settings?section=clinic");
    expect(navigateToExternal).not.toHaveBeenCalled();
  });

  it("aponta para a assinatura da clínica quando o checkout recusa porque ela já assina", async () => {
    mockFetch([
      PLANS_ROUTE,
      { method: "POST", path: CHECKOUT_PATH, status: 409, body: { code: "RESOURCE_CONFLICT", message: "Conflito." } },
    ]);
    const user = userEvent.setup();
    renderPlans();

    const profissional = await planCard("Profissional");
    await user.click(within(profissional).getByRole("button", { name: "Assinar" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Sua clínica já tem uma assinatura em andamento. Se o pagamento estiver pendente, o cartão será cobrado de novo automaticamente; se a cobrança continuar falhando, você poderá assinar de novo.");
    expect(within(alert).getByRole("link")).toHaveAttribute("href", "/billing");
    expect(navigateToExternal).not.toHaveBeenCalled();
  });
});
