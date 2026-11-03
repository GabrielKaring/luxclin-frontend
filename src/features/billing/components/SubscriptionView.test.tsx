import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { MODULE_LABELS } from "@/shared/lib/billing/labels";
import { navigateToExternal } from "@/shared/lib/navigation";
import type { ClinicAccess } from "@/shared/types/billing";
import { fakeResponse, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { readCheckoutExpectation } from "../lib/checkoutExpectation";
import { SubscriptionView } from "./SubscriptionView";

const router = { replace: jest.fn(), refresh: jest.fn(), push: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => router }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("../../../shared/lib/navigation", () => ({ navigateToExternal: jest.fn() }));

const SUBSCRIPTION_PATH = "/api/proxy/api/v1/billing/subscription";
const PLANS_PATH = "/api/proxy/api/v1/billing/plans";
const CHANGE_PATH = "/api/proxy/api/v1/billing/subscription/change";
const SCHEDULED_CHANGE_PATH = "/api/proxy/api/v1/billing/subscription/scheduled-change";
const CANCEL_PATH = "/api/proxy/api/v1/billing/subscription/cancel";
const CHECKOUT_URL = "https://app.abacatepay.com/pay/bill_9";
const UPGRADE_CHECKOUT_URL = "https://app.abacatepay.com/pay/bill_up";
const RECEIPT_URL = "https://abacatepay.com/r/1";
const CLINIC_TIMEZONE = "America/Sao_Paulo";
const NEAR_MIDNIGHT_PERIOD_END = "2026-11-10T02:00:00Z";
const NEAR_MIDNIGHT_GRACE_END = "2026-11-20T02:00:00Z";
const NEAR_MIDNIGHT_CHANGE = "2026-12-10T02:00:00Z";
const NEAR_MIDNIGHT_PAYMENT = "2026-10-10T02:30:00Z";
const UNSAFE_URL = "javascript:alert(1)";
const OFFLINE_MESSAGE = "Não foi possível falar com o servidor. Verifique a conexão.";

const PLANS = {
  data: [
    {
      code: "essencial",
      name: "Essencial",
      modules: [],
      recommended: false,
      prices: [
        { interval: "monthly", amount_cents: 12700 },
        { interval: "annual", amount_cents: 127200 },
      ],
    },
    {
      code: "profissional",
      name: "Profissional",
      modules: ["financial", "client_portal"],
      recommended: true,
      prices: [
        { interval: "monthly", amount_cents: 17700 },
        { interval: "annual", amount_cents: 177600 },
      ],
    },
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

const DOWNGRADE = { plan: "essencial", interval: "monthly", effective_at: NEAR_MIDNIGHT_PERIOD_END };

interface BillingCall {
  method: string;
  url: string;
  body: unknown;
}

interface BillingWrite {
  reply: () => Response | Promise<Response>;
  after?: unknown;
}

type User = ReturnType<typeof userEvent.setup>;

function subscription(overrides: Record<string, unknown> = {}) {
  return {
    plan: "profissional",
    interval: "monthly",
    status: "active",
    current_period_end: NEAR_MIDNIGHT_PERIOD_END,
    cancel_at_period_end: false,
    scheduled_change: null,
    payments: [],
    pending_checkout: null,
    ...overrides,
  };
}

function serveBilling(
  initial: unknown,
  writes: Record<string, BillingWrite> = {},
  plans: () => Promise<Response> | Response = () => fakeResponse(200, PLANS),
) {
  let current = initial;
  const calls: BillingCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ method, url, body: init?.body === undefined ? undefined : JSON.parse(String(init.body)) });
    if (method === "GET" && url === SUBSCRIPTION_PATH) return fakeResponse(200, { data: current });
    if (method === "GET" && url === PLANS_PATH) return plans();
    const write = writes[`${method} ${url}`];
    if (!write) return fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${method} ${url}` });
    if ("after" in write) current = write.after;
    return write.reply();
  }) as typeof fetch;
  return calls;
}

function noContent(): Response {
  return {
    status: 204,
    ok: true,
    headers: new Headers(),
    json: async () => {
      throw new SyntaxError("Unexpected end of JSON input");
    },
    text: async () => "",
    clone: noContent,
  } as unknown as Response;
}

function offline(): Response {
  throw new TypeError("Failed to fetch");
}

function heldReply() {
  let release: (response: Response) => void = () => {};
  const reply = () =>
    new Promise<Response>((resolve) => {
      release = resolve;
    });
  return { reply, release: (response: Response) => release(response) };
}

function renderView(access: ClinicAccess | null = null) {
  return renderWithProviders(<SubscriptionView access={access} />, { timezone: CLINIC_TIMEZONE });
}

function renderSubscription(data: unknown, access: ClinicAccess | null = null) {
  serveBilling(data);
  renderView(access);
}

function writesOf(calls: BillingCall[]) {
  return calls.filter((call) => call.method !== "GET");
}

function subscriptionReads(calls: BillingCall[]) {
  return calls.filter((call) => call.method === "GET" && call.url === SUBSCRIPTION_PATH).length;
}

async function openDialog(user: User, action: "Trocar de plano" | "Cancelar assinatura") {
  await user.click(await screen.findByRole("button", { name: action }));
  return screen.findByRole("dialog", { name: action });
}

async function submitCancellation(user: User, dialog: HTMLElement, reason: string, comment = "") {
  await user.selectOptions(within(dialog).getByLabelText("Motivo do cancelamento"), reason);
  if (comment) await user.type(within(dialog).getByLabelText("Comentário (opcional)"), comment);
  await user.click(within(dialog).getByRole("button", { name: "Cancelar assinatura" }));
}

function detail(term: string) {
  return screen.getByText(term, { selector: "dt" }).nextElementSibling?.textContent;
}

function paymentRows() {
  const table = screen.getByRole("table", { name: "Pagamentos da assinatura" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent?.replace(/\s/g, " ")),
    );
}

beforeEach(() => jest.clearAllMocks());

afterEach(() => window.sessionStorage.clear());

describe("SubscriptionView", () => {
  it("mostra plano, ciclo, situação, até quando o acesso está pago, troca agendada com os módulos que o catálogo diz que serão perdidos e pagamento pendente, com as datas no fuso da clínica", async () => {
    renderSubscription(
      subscription({
        scheduled_change: { plan: "essencial", interval: "annual", effective_at: NEAR_MIDNIGHT_CHANGE },
        pending_checkout: {
          checkout_url: CHECKOUT_URL,
          plan: "profissional",
          interval: "annual",
          created_at: "2026-10-09T12:00:00Z",
        },
      }),
    );

    await screen.findByText("Plano", { selector: "dt" });

    expect(detail("Plano")).toBe("Profissional");
    expect(detail("Ciclo")).toBe("Mensal");
    expect(detail("Situação")).toBe("Ativa");
    expect(detail("Acesso pago até")).toBe("09/11/2026");
    expect(screen.queryByText("Cancelada, acesso até")).not.toBeInTheDocument();

    const change = screen.getByRole("status");
    expect(change).toHaveTextContent("Essencial");
    expect(change).toHaveTextContent(/anual/i);
    expect(change).toHaveTextContent("09/12/2026");

    const lost = await screen.findByRole("note");
    expect(lost).toHaveTextContent(MODULE_LABELS.financial);
    expect(lost).toHaveTextContent(MODULE_LABELS.client_portal);

    expect(screen.getByRole("button", { name: "Continuar pagamento" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reativar" })).not.toBeInTheDocument();
  });

  it("lista os pagamentos com a data no fuso da clínica, o valor em BRL, o método traduzido e o recibo em nova aba", async () => {
    renderSubscription(
      subscription({
        payments: [
          { paid_at: NEAR_MIDNIGHT_PAYMENT, amount_cents: 24700, method: "card", receipt_url: RECEIPT_URL },
          { paid_at: "2026-09-10T15:00:00Z", amount_cents: 14700, method: "pix", receipt_url: null },
          { paid_at: "2026-08-10T15:00:00Z", amount_cents: 14700, method: "boleto", receipt_url: null },
        ],
      }),
    );

    await screen.findByRole("table", { name: "Pagamentos da assinatura" });

    expect(paymentRows()).toEqual([
      ["09/10/2026", "R$ 247,00", "Cartão", "Ver recibo"],
      ["10/09/2026", "R$ 147,00", "PIX", "—"],
      ["10/08/2026", "R$ 147,00", "boleto", "—"],
    ]);

    const cards = within(screen.getByRole("list", { name: "Pagamentos da assinatura" })).getAllByRole("listitem");
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringMatching(/09\/10\/2026.*R\$\s247,00.*Cartão.*Ver recibo/),
      expect.stringMatching(/10\/09\/2026.*R\$\s147,00.*PIX.*—/),
      expect.stringMatching(/10\/08\/2026.*R\$\s147,00.*boleto.*—/),
    ]);

    for (const receipt of screen.getAllByRole("link", { name: "Ver recibo" })) {
      expect(receipt).toHaveAttribute("href", RECEIPT_URL);
      expect(receipt).toHaveAttribute("target", "_blank");
      expect(receipt.getAttribute("rel")?.split(" ")).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
    }
    expect(screen.getAllByRole("link", { name: "Ver recibo" })).toHaveLength(2);
  });

  it("marca junto ao valor o pagamento reembolsado ou contestado e deixa sem marca o pagamento sem estorno", async () => {
    renderSubscription(
      subscription({
        payments: [
          { paid_at: "2026-10-10T15:00:00Z", amount_cents: 24700, method: "card", receipt_url: null, reversal: "refund" },
          { paid_at: "2026-09-10T15:00:00Z", amount_cents: 14700, method: "card", receipt_url: null, reversal: "chargeback" },
          { paid_at: "2026-08-10T15:00:00Z", amount_cents: 14700, method: "card", receipt_url: null, reversal: null },
        ],
      }),
    );

    await screen.findByRole("table", { name: "Pagamentos da assinatura" });

    expect(paymentRows().map((row) => row[1])).toEqual([
      expect.stringMatching(/^R\$ 247,00\s*Reembolsado$/),
      expect.stringMatching(/^R\$ 147,00\s*Contestado$/),
      "R$ 147,00",
    ]);
  });

  it("mostra desde quando o pagamento está pendente e até quando o acesso total continua, que vem do acesso da clínica", async () => {
    renderSubscription(subscription({ status: "past_due" }), {
      status: "past_due",
      trialEndsAt: null,
      deletionAt: null,
      currentPeriodEnd: NEAR_MIDNIGHT_PERIOD_END,
      graceEndsAt: NEAR_MIDNIGHT_GRACE_END,
      blockedAt: null,
    });

    await screen.findByText("Plano", { selector: "dt" });

    expect(detail("Pagamento pendente desde")).toBe("09/11/2026");
    expect(detail("Acesso total até")).toBe("19/11/2026");
  });

  it("na clínica em teste com checkout pendente, mostra o fim do teste pelo acesso, o pagamento a continuar e nenhum pagamento, sem ciclo nem ações", async () => {
    renderSubscription(
      subscription({
        status: "trial",
        interval: null,
        current_period_end: null,
        pending_checkout: { checkout_url: CHECKOUT_URL, plan: "profissional", interval: "monthly", created_at: null },
      }),
      {
        status: "trial",
        trialEndsAt: NEAR_MIDNIGHT_PERIOD_END,
        deletionAt: null,
        currentPeriodEnd: null,
        graceEndsAt: null,
        blockedAt: null,
      },
    );

    expect(await screen.findByText("Nenhum pagamento registrado ainda.")).toBeInTheDocument();
    expect(detail("Plano")).toBe("Profissional");
    expect(detail("Teste até")).toBe("09/11/2026");
    expect(screen.queryByText("Ciclo")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar pagamento" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trocar de plano" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancelar assinatura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reativar" })).not.toBeInTheDocument();
  });

  it.each([
    { caso: "cancelada", overrides: { status: "canceled" }, text: "Assine de novo para voltar a usar todos os recursos do seu plano." },
    { caso: "bloqueada", overrides: { status: "blocked" }, text: "Assine de novo para voltar a usar todos os recursos do seu plano." },
    {
      caso: "ativa com cancelamento agendado",
      overrides: { cancel_at_period_end: true },
      text: "Assine de novo para continuar depois do fim do período pago. Os dias pagos que faltam viram crédito na assinatura nova e, em outro plano, são convertidos pelo preço dele.",
    },
  ])("oferece reativar pelos planos à assinatura $caso, com crédito dos dias pagos só no cancelamento agendado", async ({ overrides, text }) => {
    renderSubscription(subscription(overrides));

    expect(await screen.findByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it.each([
    { status: "past_due", shown: true },
    { status: "suspended", shown: true },
    { status: "canceled", shown: false },
  ])("oferece regularizar por uma assinatura nova só com o pagamento pendente: $status mostra = $shown", async ({ status, shown }) => {
    renderSubscription(subscription({ status }));

    await screen.findByText("Plano", { selector: "dt" });

    const settle = screen.queryByText(
      "O último pagamento não foi aprovado. Assine de novo com outro cartão para regularizar. A assinatura anterior é cancelada quando o novo pagamento for confirmado.",
    );
    expect(settle !== null).toBe(shown);
    expect(screen.queryByRole("link", { name: "Regularizar" })?.getAttribute("href") ?? null).toBe(
      shown ? "/billing/plans" : null,
    );
    expect(screen.queryByText(/será cobrado de novo automaticamente/)).not.toBeInTheDocument();
  });

  it("não oferece reativar à assinatura suspensa, que ainda existe e se regulariza pagando", async () => {
    renderSubscription(subscription({ status: "suspended" }));

    expect(await screen.findByText("Suspensa")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reativar" })).not.toBeInTheDocument();
  });

  it("leva a clínica sem assinatura aos planos", async () => {
    renderSubscription(null);

    expect(await screen.findByText("Sua clínica ainda não tem assinatura")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver planos" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it.each([
    { caso: "a assinatura", initial: subscription(), shown: "Plano" },
    { caso: "o aviso de clínica sem assinatura", initial: null, shown: "Sua clínica ainda não tem assinatura" },
  ])("quando a atualização falha com $caso na tela, avisa e mantém o que já estava carregado", async ({ initial, shown }) => {
    serveBilling(initial);
    const { client } = renderView();
    await screen.findByText(shown);

    globalThis.fetch = jest.fn(async () =>
      fakeResponse(500, { error: true, code: "SERVER_ERROR", message: "Erro interno." }),
    ) as typeof fetch;
    act(() => void client.refetchQueries({ queryKey: ["billing-subscription"] }));

    expect(
      await screen.findByText(
        "Não foi possível atualizar a assinatura. Você está vendo os últimos dados carregados.",
        undefined,
        { timeout: 3_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it("não transforma em link o recibo nem o pagamento pendente com endereço que não é http(s)", async () => {
    renderSubscription(
      subscription({
        payments: [{ paid_at: NEAR_MIDNIGHT_PAYMENT, amount_cents: 24700, method: "card", receipt_url: UNSAFE_URL }],
        pending_checkout: { checkout_url: UNSAFE_URL, plan: "profissional", interval: "annual", created_at: null },
      }),
    );

    await screen.findByRole("table", { name: "Pagamentos da assinatura" });

    expect(paymentRows()).toEqual([["09/10/2026", "R$ 247,00", "Cartão", "—"]]);
    expect(screen.queryByText("Continuar pagamento")).not.toBeInTheDocument();
    expect(screen.queryAllByRole("link").map((link) => link.getAttribute("href"))).not.toContain(UNSAFE_URL);
  });

  it.each([
    {
      state: "enquanto a leitura não volta",
      backend: () => {
        globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
      },
      text: "Carregando assinatura",
    },
    {
      state: "quando a leitura é recusada",
      backend: () => mockFetch([{ path: SUBSCRIPTION_PATH, status: 403, body: { code: "FORBIDDEN", message: "Sem permissão." } }]),
      text: "Não foi possível carregar a assinatura",
    },
  ])("não confunde com a clínica sem assinatura $state", async ({ backend, text }) => {
    backend();
    renderView();

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByText("Sua clínica ainda não tem assinatura")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver planos" })).not.toBeInTheDocument();
  });

  it("não oferece trocar de plano nem cancelar à assinatura que não está ativa", async () => {
    renderSubscription(subscription({ status: "past_due" }));

    await screen.findByText("Plano", { selector: "dt" });

    expect(screen.queryByRole("button", { name: "Trocar de plano" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancelar assinatura" })).not.toBeInTheDocument();
  });

  describe("troca de plano", () => {
    it("não oferece a combinação atual e, do anual para o mensal, só explica que é preciso cancelar e assinar de novo, sem confirmar", async () => {
      serveBilling(subscription({ interval: "annual" }));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await within(dialog).findByRole("radio", { name: /Essencial/ });
      expect(within(dialog).getAllByRole("radio")).toHaveLength(1);

      await user.click(within(dialog).getByRole("button", { name: "Mensal" }));

      expect(dialog).toHaveTextContent(/só cancelando no fim do período pago e assinando de novo/);
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("button", { name: "Confirmar troca" })).not.toBeInTheDocument();
    });

    it("no downgrade avisa dos módulos perdidos antes de confirmar e, aceito, relê assinatura e /me, mostra a troca agendada e avisa a data no fuso da clínica e os módulos que deixam de valer nela", async () => {
      const calls = serveBilling(subscription(), {
        [`POST ${CHANGE_PATH}`]: {
          reply: () => fakeResponse(200, { data: { scheduled_change: DOWNGRADE, lost_modules: ["financial", "client_portal"] } }),
          after: subscription({ scheduled_change: DOWNGRADE }),
        },
      });
      const user = userEvent.setup();
      const { client } = renderView();
      client.setQueryData(["me"], { data: { name: "Ana" } });

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(await within(dialog).findByRole("radio", { name: /Essencial/ }));

      const warning = within(dialog).getByRole("note");
      expect(warning).toHaveTextContent(MODULE_LABELS.financial);
      expect(warning).toHaveTextContent(MODULE_LABELS.client_portal);
      expect(writesOf(calls)).toEqual([]);

      await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));

      expect(await screen.findByRole("status")).toHaveTextContent(/Troca agendada.*Essencial/);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByRole("note")).toHaveTextContent(MODULE_LABELS.financial);
      expect(screen.getByRole("note")).toHaveTextContent(MODULE_LABELS.client_portal);
      expect(writesOf(calls)).toEqual([
        { method: "POST", url: CHANGE_PATH, body: { plan: "essencial", interval: "monthly" } },
      ]);
      expect(subscriptionReads(calls)).toBe(2);
      expect(client.getQueryState(["me"])?.isInvalidated).toBe(true);
      expect(router.refresh).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledTimes(1);
      expect(toast.success).toHaveBeenCalledWith(
        "Troca de plano agendada para 09/11/2026. Financeiro e comissões e Portal do Paciente deixam de valer nessa data: exporte os dados antes.",
      );
    });

    it("avisa, pelos módulos do Premium no catálogo, o que a clínica perde trocando dele para o Profissional", async () => {
      const calls = serveBilling(subscription({ plan: "premium" }), {}, () =>
        fakeResponse(200, { data: [...PLANS.data, PREMIUM] }),
      );
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(await within(dialog).findByRole("radio", { name: /Profissional/ }));

      const warning = within(dialog).getByRole("note");
      expect(warning).toHaveTextContent(MODULE_LABELS.predictive_analytics);
      expect(warning).not.toHaveTextContent(MODULE_LABELS.financial);
      expect(writesOf(calls)).toEqual([]);
    });

    it("mostra em cada opção o preço por mês e, no anual, o valor por mês arredondado e o total cobrado por ano", async () => {
      serveBilling(subscription({ plan: "essencial" }));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      const option = () => within(dialog).getByRole("radio", { name: /Profissional/ }).closest("label");
      await within(dialog).findByRole("radio", { name: /Profissional/ });

      expect(option()).toHaveTextContent(/^Profissional\s*R\$\s177\/mês$/);

      await user.click(within(dialog).getByRole("button", { name: "Anual" }));

      expect(option()).toHaveTextContent(/R\$\s148\/mês, cobrado R\$\s1\.776 por ano$/);
    });

    it("trocar o ciclo desfaz o plano escolhido e só deixa confirmar depois de escolher de novo", async () => {
      const calls = serveBilling(subscription({ plan: "essencial" }));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(await within(dialog).findByRole("radio", { name: /Profissional/ }));
      expect(within(dialog).getByRole("button", { name: "Confirmar troca" })).toBeEnabled();

      await user.click(within(dialog).getByRole("button", { name: "Anual" }));

      expect(within(dialog).getByRole("radio", { name: /Profissional/ })).not.toBeChecked();
      expect(within(dialog).getByRole("button", { name: "Confirmar troca" })).toBeDisabled();
      expect(writesOf(calls)).toEqual([]);
    });

    it("do Profissional mensal no ciclo Anual não oferece o Essencial, que é menor, e oferece o Profissional anual", async () => {
      serveBilling(subscription());
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await within(dialog).findByRole("radio", { name: /Essencial/ });
      await user.click(within(dialog).getByRole("button", { name: "Anual" }));

      expect(within(dialog).getAllByRole("radio")).toEqual([within(dialog).getByRole("radio", { name: /Profissional/ })]);
      expect(dialog).not.toHaveTextContent(/troque o plano no ciclo atual/);
    });

    it("explica que o plano menor se troca no ciclo atual quando trocar o ciclo deixaria só planos menores", async () => {
      const monthlyOnlyProfissional = { ...PLANS.data[1], prices: [PLANS.data[1].prices[0]] };
      serveBilling(subscription(), {}, () => fakeResponse(200, { data: [PLANS.data[0], monthlyOnlyProfissional] }));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await within(dialog).findByRole("radio", { name: /Essencial/ });
      await user.click(within(dialog).getByRole("button", { name: "Anual" }));

      expect(dialog).toHaveTextContent("Para ir a um plano menor, troque o plano no ciclo atual e, depois, o ciclo.");
      expect(within(dialog).queryByText("Nenhum outro plano disponível neste ciclo.")).not.toBeInTheDocument();
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Confirmar troca" })).toBeDisabled();
    });

    it("do mensal para o anual mostra o valor do plano anual e que os dias pagos da mensal somam ao período, relê a assinatura e, em Ir para o pagamento, grava o plano e o ciclo esperados e sai para o checkout", async () => {
      const calls = serveBilling(subscription(), {
        [`POST ${CHANGE_PATH}`]: {
          reply: () => fakeResponse(201, { data: { checkout_url: UPGRADE_CHECKOUT_URL, amount_cents: 5033 } }),
        },
      });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(within(dialog).getByRole("button", { name: "Anual" }));
      await user.click(await within(dialog).findByRole("radio", { name: /Profissional/ }));
      expect(within(dialog).queryByRole("note")).not.toBeInTheDocument();
      await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));

      const pay = await within(dialog).findByRole("button", { name: "Ir para o pagamento" });
      expect(dialog).toHaveTextContent(/Valor do plano Profissional \(anual\):\sR\$\s50,33\./);
      expect(dialog).toHaveTextContent("Os dias pagos que faltam da mensal são somados ao período anual.");
      expect(dialog).not.toHaveTextContent(/Valor proporcional/);
      await waitFor(() => expect(subscriptionReads(calls)).toBe(2));
      expect(navigateToExternal).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();

      await user.click(pay);

      expect(navigateToExternal).toHaveBeenCalledWith(UPGRADE_CHECKOUT_URL);
      expect(readCheckoutExpectation()).toEqual({ plan: "profissional", interval: "annual" });
      expect(writesOf(calls)).toEqual([
        { method: "POST", url: CHANGE_PATH, body: { plan: "profissional", interval: "annual" } },
      ]);
    });

    it("no upgrade dentro do mesmo ciclo mostra o valor proporcional da troca, sem falar em dias somados ao período", async () => {
      serveBilling(subscription({ plan: "essencial" }), {
        [`POST ${CHANGE_PATH}`]: {
          reply: () => fakeResponse(201, { data: { checkout_url: UPGRADE_CHECKOUT_URL, amount_cents: 5033 } }),
        },
      });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(await within(dialog).findByRole("radio", { name: /Profissional/ }));
      await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));

      await within(dialog).findByRole("button", { name: "Ir para o pagamento" });
      expect(dialog).toHaveTextContent(/Valor proporcional da troca para o plano Profissional \(mensal\):\sR\$\s50,33\./);
      expect(dialog).not.toHaveTextContent(/somados ao período anual/);
    });

    it("recusa o endereço de pagamento da troca que não é http(s): mostra o erro no diálogo e não oferece sair para ele", async () => {
      serveBilling(subscription(), {
        [`POST ${CHANGE_PATH}`]: { reply: () => fakeResponse(201, { data: { checkout_url: UNSAFE_URL, amount_cents: 5033 } }) },
      });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(within(dialog).getByRole("button", { name: "Anual" }));
      await user.click(await within(dialog).findByRole("radio", { name: /Profissional/ }));
      await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(/Não foi possível abrir o pagamento/);
      expect(within(dialog).queryByRole("button", { name: "Ir para o pagamento" })).not.toBeInTheDocument();
      expect(navigateToExternal).not.toHaveBeenCalled();
      expect(readCheckoutExpectation()).toBeNull();
    });

    it.each([
      {
        caso: "409 com o motivo do back",
        reply: () => fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "A assinatura já tem uma troca agendada." }),
        text: "A assinatura já tem uma troca agendada.",
      },
      {
        caso: "409 sem motivo",
        reply: () => fakeResponse(409, { code: "RESOURCE_CONFLICT" }),
        text: "Essa troca não está disponível para a assinatura atual.",
      },
      {
        caso: "503 SERVICE_UNAVAILABLE",
        reply: () => fakeResponse(503, { code: "SERVICE_UNAVAILABLE", message: "Gateway fora." }),
        text: /Não foi possível abrir o pagamento agora/,
      },
      {
        caso: "sem conexão",
        reply: offline,
        text: OFFLINE_MESSAGE,
      },
    ])("mostra no diálogo de troca a mensagem do $caso e não dá a troca como feita", async ({ reply, text }) => {
      const calls = serveBilling(subscription(), { [`POST ${CHANGE_PATH}`]: { reply } });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");
      await user.click(await within(dialog).findByRole("radio", { name: /Essencial/ }));
      await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
      expect(screen.getByRole("dialog", { name: "Trocar de plano" })).toBe(dialog);
      expect(screen.queryByText(/Troca agendada/)).not.toBeInTheDocument();
      expect(subscriptionReads(calls)).toBe(1);
      expect(toast.success).not.toHaveBeenCalled();
      expect(router.refresh).not.toHaveBeenCalled();
    });

    it("mostra o carregamento do catálogo no diálogo de troca sem permitir confirmar", async () => {
      serveBilling(subscription(), {}, () => new Promise<Response>(() => {}));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");

      expect(within(dialog).getByText("Carregando planos")).toBeInTheDocument();
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Confirmar troca" })).toBeDisabled();
    });

    it("quando o catálogo falha no diálogo de troca, avisa e lista os planos ao tentar de novo", async () => {
      let plansReads = 0;
      serveBilling(subscription(), {}, () => {
        plansReads += 1;
        return plansReads === 1 ? fakeResponse(403, { code: "FORBIDDEN", message: "Sem permissão." }) : fakeResponse(200, PLANS);
      });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");

      expect(await within(dialog).findByText("Não foi possível carregar os planos.")).toBeInTheDocument();
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();

      await user.click(within(dialog).getByRole("button", { name: "Tentar novamente" }));

      expect(await within(dialog).findByRole("radio", { name: /Essencial/ })).toBeInTheDocument();
      expect(within(dialog).queryByText("Não foi possível carregar os planos.")).not.toBeInTheDocument();
    });

    it("avisa que não há outro plano no ciclo quando o catálogo só tem a combinação atual", async () => {
      serveBilling(subscription(), {}, () => fakeResponse(200, { data: [PLANS.data[1]] }));
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Trocar de plano");

      expect(await within(dialog).findByText("Nenhum outro plano disponível neste ciclo.")).toBeInTheDocument();
      expect(within(dialog).queryByRole("radio")).not.toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Confirmar troca" })).toBeDisabled();
    });

    it("continuar o pagamento pendente da assinatura ativa grava o plano e o ciclo esperados no retorno e sai para o endereço do pagamento", async () => {
      renderSubscription(
        subscription({
          pending_checkout: { checkout_url: CHECKOUT_URL, plan: "profissional", interval: "annual", created_at: null },
        }),
      );
      const user = userEvent.setup();

      await user.click(await screen.findByRole("button", { name: "Continuar pagamento" }));

      expect(readCheckoutExpectation()).toEqual({ plan: "profissional", interval: "annual" });
      expect(navigateToExternal).toHaveBeenCalledWith(CHECKOUT_URL);
    });

    it("desfaz a troca agendada pelo botão fora do aviso anunciado, com DELETE sem depender do corpo, avisa e relê a assinatura e o /me", async () => {
      const calls = serveBilling(subscription({ scheduled_change: DOWNGRADE }), {
        [`DELETE ${SCHEDULED_CHANGE_PATH}`]: { reply: noContent, after: subscription() },
      });
      const user = userEvent.setup();
      const { client } = renderView();
      client.setQueryData(["me"], { data: { name: "Ana" } });

      const undo = await screen.findByRole("button", { name: "Desfazer mudança agendada" });
      expect(screen.getByRole("status")).not.toContainElement(undo);
      await user.click(undo);

      await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
      expect(writesOf(calls)).toEqual([{ method: "DELETE", url: SCHEDULED_CHANGE_PATH, body: undefined }]);
      expect(subscriptionReads(calls)).toBe(2);
      expect(toast.success).toHaveBeenCalledTimes(1);
      expect(toast.error).not.toHaveBeenCalled();
      expect(router.refresh).toHaveBeenCalled();
      expect(client.getQueryState(["me"])?.isInvalidated).toBe(true);
    });

    it("quando o desfazer é recusado, avisa o motivo do back e relê a assinatura para mostrar o estado real", async () => {
      const calls = serveBilling(subscription({ scheduled_change: DOWNGRADE }), {
        [`DELETE ${SCHEDULED_CHANGE_PATH}`]: {
          reply: () => fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "O downgrade já foi cobrado e não pode ser desfeito." }),
          after: subscription(),
        },
      });
      const user = userEvent.setup();
      renderView();

      await user.click(await screen.findByRole("button", { name: "Desfazer mudança agendada" }));

      await waitFor(() => expect(toast.error).toHaveBeenCalledWith("O downgrade já foi cobrado e não pode ser desfeito."));
      await waitFor(() => expect(screen.queryByRole("status")).not.toBeInTheDocument());
      expect(subscriptionReads(calls)).toBe(2);
      expect(toast.success).not.toHaveBeenCalled();
    });
  });

  describe("cancelamento", () => {
    it("confirma o cancelamento com o botão destrutivo", async () => {
      serveBilling(subscription());
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Cancelar assinatura");

      expect(within(dialog).getByRole("button", { name: "Cancelar assinatura" })).toHaveClass("bg-destructive");
    });

    it("lembra até quando a clínica mantém o acesso e não envia sem o motivo", async () => {
      const calls = serveBilling(subscription());
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Cancelar assinatura");
      expect(dialog).toHaveTextContent("Você mantém o acesso até 09/11/2026");

      await user.click(within(dialog).getByRole("button", { name: "Cancelar assinatura" }));

      expect(await within(dialog).findByText("Escolha o motivo do cancelamento.")).toBeInTheDocument();
      expect(writesOf(calls)).toEqual([]);
    });

    it("recusa no cliente o comentário acima de 1000 caracteres, marca o campo e não envia", async () => {
      const calls = serveBilling(subscription());
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Cancelar assinatura");
      const comment = within(dialog).getByLabelText("Comentário (opcional)");
      expect(comment).toHaveAttribute("maxLength", "1000");

      await user.selectOptions(within(dialog).getByLabelText("Motivo do cancelamento"), "Outro motivo");
      fireEvent.change(comment, { target: { value: "a".repeat(1001) } });
      await user.click(within(dialog).getByRole("button", { name: "Cancelar assinatura" }));

      expect(await within(dialog).findByText("O comentário deve ter no máximo 1000 caracteres.")).toBeInTheDocument();
      expect(comment).toHaveAttribute("aria-invalid", "true");
      expect(writesOf(calls)).toEqual([]);
    });

    it.each([
      { caso: "com comentário só de espaços", reason: "A clínica não está usando o sistema", comment: "   ", body: { reason: "not_using" } },
      {
        caso: "com comentário",
        reason: "O preço está alto para a clínica",
        comment: "  caro demais  ",
        body: { reason: "too_expensive", comment: "caro demais" },
      },
    ])("cancela $caso enviando o motivo e o comentário aparado, a resposta atualiza a tela sem nova leitura e o /me é relido", async ({ reason, comment, body }) => {
      const canceled = subscription({ cancel_at_period_end: true });
      const calls = serveBilling(subscription(), {
        [`POST ${CANCEL_PATH}`]: { reply: () => fakeResponse(200, { data: canceled }), after: canceled },
      });
      const user = userEvent.setup();
      const { client } = renderView();
      client.setQueryData(["me"], { data: { name: "Ana" } });

      const dialog = await openDialog(user, "Cancelar assinatura");
      await submitCancellation(user, dialog, reason, comment);

      await waitFor(() => expect(detail("Cancelada, acesso até")).toBe("09/11/2026"));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Trocar de plano" })).not.toBeInTheDocument();
      expect(writesOf(calls)).toEqual([{ method: "POST", url: CANCEL_PATH, body }]);
      expect(subscriptionReads(calls)).toBe(1);
      expect(client.getQueryState(["me"])?.isInvalidated).toBe(true);
      expect(router.refresh).toHaveBeenCalled();
      expect(toast.success).toHaveBeenCalledTimes(1);
    });

    it.each([
      {
        caso: "409 com o motivo do back",
        reply: () => fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "A assinatura já está cancelada." }),
        text: "A assinatura já está cancelada.",
      },
      {
        caso: "409 com motivo em branco",
        reply: () => fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "   " }),
        text: "A assinatura já foi cancelada ou não pode ser cancelada agora.",
      },
      {
        caso: "422 VALIDATION_ERROR",
        reply: () =>
          fakeResponse(422, { code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { reason: ["O motivo informado é inválido."] } }),
        text: /O motivo informado é inválido\./,
      },
      {
        caso: "429 com Retry-After",
        reply: () => fakeResponse(429, { code: "TOO_MANY_REQUESTS", message: "Too Many Attempts." }, { "Retry-After": "30" }),
        text: /Aguarde 30 segundos/,
      },
      {
        caso: "503 SERVICE_UNAVAILABLE",
        reply: () => fakeResponse(503, { code: "SERVICE_UNAVAILABLE", message: "Gateway fora." }),
        text: "Não foi possível falar com o gateway de pagamento, e a assinatura não foi cancelada. Tente de novo em alguns minutos.",
      },
      {
        caso: "sem conexão",
        reply: offline,
        text: OFFLINE_MESSAGE,
      },
    ])("mostra no diálogo a mensagem do $caso e não dá a assinatura como cancelada", async ({ reply, text }) => {
      serveBilling(subscription(), { [`POST ${CANCEL_PATH}`]: { reply } });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, "Cancelar assinatura");
      await submitCancellation(user, dialog, "Outro motivo");

      expect(await within(dialog).findByRole("alert")).toHaveTextContent(text);
      expect(toast.success).not.toHaveBeenCalled();
      expect(router.refresh).not.toHaveBeenCalled();
    });
  });

  describe("diálogos durante o envio", () => {
    it.each([
      {
        dialogName: "Cancelar assinatura" as const,
        path: CANCEL_PATH,
        send: (user: User, dialog: HTMLElement) => submitCancellation(user, dialog, "Outro motivo"),
        pendingLabel: "Cancelando…",
      },
      {
        dialogName: "Trocar de plano" as const,
        path: CHANGE_PATH,
        send: async (user: User, dialog: HTMLElement) => {
          await user.click(await within(dialog).findByRole("radio", { name: /Essencial/ }));
          await user.click(within(dialog).getByRole("button", { name: "Confirmar troca" }));
        },
        pendingLabel: "Trocando…",
      },
    ])("$dialogName não fecha por Esc nem por clique fora enquanto envia e volta a fechar quando o envio termina", async ({ dialogName, path, send, pendingLabel }) => {
      const held = heldReply();
      serveBilling(subscription(), { [`POST ${path}`]: { reply: held.reply } });
      const user = userEvent.setup();
      renderView();

      const dialog = await openDialog(user, dialogName);
      await send(user, dialog);
      expect(await within(dialog).findByRole("button", { name: pendingLabel })).toBeDisabled();

      await user.keyboard("{Escape}");
      fireEvent.pointerDown(document.body);

      expect(screen.getByRole("dialog", { name: dialogName })).toBe(dialog);

      held.release(fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "Recusado pelo back." }));
      expect(await within(dialog).findByRole("alert")).toHaveTextContent("Recusado pelo back.");

      await user.keyboard("{Escape}");

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
  });
});
