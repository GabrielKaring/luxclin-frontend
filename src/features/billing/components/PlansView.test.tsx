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

const ESSENCIAL = {
  code: "essencial",
  name: "Essencial",
  modules: [],
  recommended: true,
  prices: [
    { interval: "monthly", amount_cents: 12700 },
    { interval: "annual", amount_cents: 127200 },
  ],
};

const PROFISSIONAL = {
  code: "profissional",
  name: "Profissional",
  modules: ["financial", "client_portal"],
  recommended: false,
  prices: [
    { interval: "monthly", amount_cents: 17700 },
    { interval: "annual", amount_cents: 177600 },
  ],
};

const PREMIUM = {
  code: "premium",
  name: "Premium",
  modules: ["financial", "client_portal", "predictive_analytics"],
  recommended: false,
  prices: [
    { interval: "monthly", amount_cents: 49700 },
    { interval: "annual", amount_cents: 496800 },
  ],
};

const PLANS_PATH = "/api/proxy/api/v1/billing/plans";

const PLANS_ROUTE = { path: PLANS_PATH, body: { data: [ESSENCIAL, PROFISSIONAL, PREMIUM] } };

function pricedAt<T extends object>(plan: T, prices: { interval: string; amount_cents: number }[]) {
  return { ...plan, prices };
}

function plansRoute(...data: unknown[]) {
  return { path: PLANS_PATH, body: { data } };
}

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
  it("no mensal mostra o preço por mês em reais inteiros, sem centavos zerados", async () => {
    mockFetch([PLANS_ROUTE]);
    renderPlans();

    expect(await planCard("Essencial")).toHaveTextContent(/R\$\s127\/mês/);
    expect(await planCard("Profissional")).toHaveTextContent(/R\$\s177\/mês/);
    expect(await planCard("Premium")).toHaveTextContent(/R\$\s497\/mês/);
    expect(document.body).not.toHaveTextContent(/,00/);
  });

  it("no anual mostra o mensal riscado, o valor por mês, o total cobrado uma vez por ano e a economia de cada plano, sem os 2 meses de desconto", async () => {
    mockFetch([PLANS_ROUTE]);
    const user = userEvent.setup();
    renderPlans();

    await planCard("Essencial");
    await user.click(screen.getByRole("button", { name: "Anual" }));

    for (const [name, monthly, perMonth, charged, savings] of [
      ["Essencial", "R$ 127", /R\$\s106\/mês/, /cobrado R\$\s1\.272 uma vez por ano/, /Economize R\$\s252 por ano/],
      ["Profissional", "R$ 177", /R\$\s148\/mês/, /cobrado R\$\s1\.776 uma vez por ano/, /Economize R\$\s348 por ano/],
      ["Premium", "R$ 497", /R\$\s414\/mês/, /cobrado R\$\s4\.968 uma vez por ano/, /Economize R\$\s996 por ano/],
    ] as const) {
      const card = await planCard(name);
      expect(within(card).getByText(monthly, { selector: "s" })).toBeInTheDocument();
      expect(card).toHaveTextContent(perMonth);
      expect(card).toHaveTextContent(charged);
      expect(card).toHaveTextContent(savings);
      expect(card).not.toHaveTextContent(/\/ano/);
    }
    expect(screen.queryByText("2 meses de desconto")).not.toBeInTheDocument();
  });

  it("sem o preço mensal do plano, mostra o anual por mês arredondado para baixo no real, sem riscado, economia nem diferença para o Essencial", async () => {
    mockFetch([plansRoute(ESSENCIAL, pricedAt(PROFISSIONAL, [{ interval: "annual", amount_cents: 179900 }]))]);
    const user = userEvent.setup();
    renderPlans();

    const profissional = await planCard("Profissional");
    await user.click(screen.getByRole("button", { name: "Anual" }));

    expect(profissional).toHaveTextContent(/R\$\s149\/mês/);
    expect(profissional).toHaveTextContent(/cobrado R\$\s1\.799 uma vez por ano/);
    expect(profissional.querySelector("s")).toBeNull();
    expect(profissional).not.toHaveTextContent(/Economize/);
    expect(profissional).not.toHaveTextContent(/a mais que o Essencial/);
  });

  it("não mostra economia quando o anual não sai mais barato que doze mensais", async () => {
    mockFetch([
      plansRoute(
        pricedAt(ESSENCIAL, [
          { interval: "monthly", amount_cents: 12700 },
          { interval: "annual", amount_cents: 152400 },
        ]),
      ),
    ]);
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    await user.click(screen.getByRole("button", { name: "Anual" }));

    expect(essencial).toHaveTextContent(/cobrado R\$\s1\.524 uma vez por ano/);
    expect(essencial).not.toHaveTextContent(/Economize/);
  });

  it("mostra só no Profissional, nos dois ciclos, quanto ele custa a mais por mês que o Essencial", async () => {
    mockFetch([PLANS_ROUTE]);
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    const profissional = await planCard("Profissional");
    const premium = await planCard("Premium");

    for (const interval of ["Mensal", "Anual"]) {
      await user.click(screen.getByRole("button", { name: interval }));
      expect(profissional).toHaveTextContent(/R\$\s50 a mais que o Essencial/);
      expect(essencial).not.toHaveTextContent(/a mais que o Essencial/);
      expect(premium).not.toHaveTextContent(/a mais que o Essencial/);
    }
  });

  it("com o preço de fundadora mostra os centavos que existem e a diferença sobre os mensais de fundadora", async () => {
    mockFetch([
      plansRoute(
        pricedAt(ESSENCIAL, [
          { interval: "monthly", amount_cents: 6350 },
          { interval: "annual", amount_cents: 63600 },
        ]),
        pricedAt(PROFISSIONAL, [
          { interval: "monthly", amount_cents: 8850 },
          { interval: "annual", amount_cents: 88800 },
        ]),
        PREMIUM,
      ),
    ]);
    const user = userEvent.setup();
    renderPlans();

    const essencial = await planCard("Essencial");
    const profissional = await planCard("Profissional");

    expect(essencial).toHaveTextContent(/R\$\s63,50\/mês/);
    expect(profissional).toHaveTextContent(/R\$\s88,50\/mês/);
    expect(profissional).toHaveTextContent(/R\$\s25 a mais que o Essencial/);

    await user.click(screen.getByRole("button", { name: "Anual" }));

    expect(within(profissional).getByText("R$ 88,50", { selector: "s" })).toBeInTheDocument();
    expect(profissional).toHaveTextContent(/R\$\s74\/mês/);
    expect(profissional).toHaveTextContent(/cobrado R\$\s888 uma vez por ano/);
    expect(profissional).toHaveTextContent(/Economize R\$\s174 por ano/);
  });

  it("lista os módulos de cada plano, destaca o recomendado e vende o Premium listado como os outros planos", async () => {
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

    for (const label of Object.values(MODULE_LABELS)) {
      expect(within(premium).getByText(label)).toBeInTheDocument();
    }
    expect(within(premium).getByRole("button", { name: "Assinar" })).toBeEnabled();
    expect(screen.queryByText("Em breve")).not.toBeInTheDocument();
  });

  it("não mostra cartão do Premium que a lista de planos não traz, nem para a clínica que já o tem", async () => {
    mockFetch([plansRoute(ESSENCIAL, PROFISSIONAL)]);
    renderWithProviders(<PlansView currentPlan="premium" currentInterval={null} />);

    await planCard("Essencial");

    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.queryByRole("article", { name: /Premium/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Em breve")).not.toBeInTheDocument();
  });

  it("abre no ciclo contratado e marca o plano atual só nele", async () => {
    mockFetch([PLANS_ROUTE]);
    const user = userEvent.setup();
    renderWithProviders(<PlansView currentPlan="essencial" currentInterval="annual" />);

    const essencial = await planCard("Essencial");

    expect(essencial).toHaveTextContent(/cobrado R\$\s1\.272 uma vez por ano/);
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
    expect(subscribeButtons()).toHaveLength(3);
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
    expect(alert).toHaveTextContent("Sua clínica já tem uma assinatura ativa e paga. Para mudar de plano, use Trocar de plano em Minha assinatura.");
    expect(within(alert).getByRole("link")).toHaveAttribute("href", "/billing");
    expect(navigateToExternal).not.toHaveBeenCalled();
  });
});
