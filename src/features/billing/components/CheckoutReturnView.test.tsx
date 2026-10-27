import type { QueryClient } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BillingSubscription } from "@/shared/types/billing";
import { fakeResponse } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { readCheckoutExpectation, rememberCheckoutExpectation } from "../lib/checkoutExpectation";
import { CHECKOUT_POLL_INTERVAL_MS, CHECKOUT_POLL_TIMEOUT_MS } from "../lib/checkoutReturn";
import { CheckoutReturnView } from "./CheckoutReturnView";

const router = { replace: jest.fn(), refresh: jest.fn(), push: jest.fn() };
jest.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
  usePathname: () => window.location.pathname,
}));

const SUBSCRIPTION = "/api/proxy/api/v1/billing/subscription";
const VERIFY = "/api/proxy/api/v1/billing/checkout/verify";
const WAITING = "Confirmando seu pagamento…";
const VERIFY_BUTTON = "Verificar pagamento";

type Reply = () => Response;

interface BillingCall {
  method: string;
  url: string;
  body: unknown;
}

function subscriptionWith(status: string, overrides: Record<string, unknown> = {}) {
  return {
    data: {
      plan: "profissional",
      interval: "monthly",
      status,
      current_period_end: null,
      cancel_at_period_end: false,
      scheduled_change: null,
      payments: [],
      pending_checkout: {
        checkout_url: "https://app.abacatepay.com/pay/bill_123",
        plan: "profissional",
        interval: "monthly",
        created_at: "2026-10-10T11:58:00Z",
      },
      ...overrides,
    },
  };
}

function corruptStoredExpectation() {
  rememberCheckoutExpectation({ plan: "profissional", interval: "annual" });
  window.sessionStorage.setItem(window.sessionStorage.key(0) ?? "", "{não é json");
}

const ACTIVE_IN_CACHE: BillingSubscription = {
  plan: "profissional",
  interval: "monthly",
  status: "active",
  currentPeriodEnd: "2026-11-10T12:00:00Z",
  cancelAtPeriodEnd: false,
  scheduledChange: null,
  payments: [],
  pendingCheckout: null,
};

const ok = (body: unknown): Reply => () => fakeResponse(200, body);
const notYet = ok(subscriptionWith("trial"));
const active = ok(subscriptionWith("active", { pending_checkout: null }));

function serveBilling({ subscription, verify = [] }: { subscription: Reply[]; verify?: Reply[] }) {
  const calls: BillingCall[] = [];
  const replies: Record<string, Reply[]> = { [`GET ${SUBSCRIPTION}`]: subscription, [`POST ${VERIFY}`]: verify };
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ method, url, body: init?.body });
    const route = replies[`${method} ${url}`];
    if (!route?.length) return fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${method} ${url}` });
    const served = calls.filter((call) => call.method === method && call.url === url).length;
    return route[Math.min(served, route.length) - 1]();
  }) as typeof fetch;
  return calls;
}

function subscriptionReads(calls: BillingCall[]) {
  return calls.filter((call) => call.method === "GET" && call.url === SUBSCRIPTION).length;
}

function renderReturn(client: QueryClient = createTestQueryClient()) {
  render(<CheckoutReturnView />, { wrapper: queryWrapper(client) });
  return client;
}

function withCachedMe() {
  const client = createTestQueryClient();
  client.setQueryData(["me"], { data: { name: "Ana" } });
  return client;
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function verifyAfterTimeout() {
  const user = userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
  await advance(CHECKOUT_POLL_TIMEOUT_MS);
  await user.click(screen.getByRole("button", { name: VERIFY_BUTTON }));
  await advance(0);
}

function expectWentToDashboard(client: QueryClient) {
  expect(client.getQueryState(["me"])?.isInvalidated).toBe(true);
  expect(router.refresh).toHaveBeenCalled();
  expect(router.replace).toHaveBeenCalledWith("/dashboard");
}

function expectStayed() {
  expect(router.replace).not.toHaveBeenCalled();
  expect(router.refresh).not.toHaveBeenCalled();
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-10-10T12:00:00Z") });
  router.replace.mockReset();
  router.refresh.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
  window.history.replaceState({}, "", "/");
  window.sessionStorage.clear();
});

describe("CheckoutReturnView", () => {
  it.each([
    { caso: "ainda em teste, com o checkout pendente", body: subscriptionWith("trial") },
    { caso: "sem assinatura (data null)", body: { data: null } },
    { caso: "com status fora do contrato (pending)", body: subscriptionWith("pending") },
    { caso: "com status em maiúsculas (ACTIVE)", body: subscriptionWith("ACTIVE") },
    { caso: "active com o checkout ainda pendente", body: subscriptionWith("active") },
  ])(
    "com a assinatura $caso, consulta a cada 3 s sem confirmar e, esgotado 1 min, para de consultar e oferece a verificação",
    async ({ body }) => {
      const calls = serveBilling({ subscription: [ok(body)] });
      renderReturn();

      await advance(0);
      expect(screen.getByText(WAITING)).toBeInTheDocument();
      expect(subscriptionReads(calls)).toBe(1);

      await advance(CHECKOUT_POLL_INTERVAL_MS);
      expect(subscriptionReads(calls)).toBe(2);
      await advance(CHECKOUT_POLL_INTERVAL_MS);
      expect(subscriptionReads(calls)).toBe(3);

      await advance(CHECKOUT_POLL_TIMEOUT_MS - 2 * CHECKOUT_POLL_INTERVAL_MS - 1);
      expect(screen.getByText(WAITING)).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: VERIFY_BUTTON })).not.toBeInTheDocument();

      await advance(1);
      expect(screen.getByRole("button", { name: VERIFY_BUTTON })).toBeInTheDocument();
      const readsAtTimeout = subscriptionReads(calls);

      await advance(5 * CHECKOUT_POLL_INTERVAL_MS);
      expect(subscriptionReads(calls)).toBe(readsAtTimeout);
      expectStayed();
    },
  );

  it("enquanto confirma o pagamento, o indicador ao lado do texto de espera gira só sem preferência de movimento reduzido", async () => {
    serveBilling({ subscription: [notYet] });
    renderReturn();

    await advance(0);

    const spinner = screen.getByText(WAITING).closest("[aria-live]")?.querySelector("svg");
    expect(spinner).toHaveClass("motion-safe:animate-spin");
    expect(spinner).not.toHaveClass("animate-spin");
  });

  it("vai ao painel quando a consulta passa a dizer active: invalida o /me, atualiza a rota do servidor e troca a URL", async () => {
    serveBilling({ subscription: [notYet, active] });
    const client = renderReturn(withCachedMe());

    await advance(0);
    expectStayed();

    await advance(CHECKOUT_POLL_INTERVAL_MS);
    await waitFor(() => expectWentToDashboard(client));
  });

  it("não confirma pela assinatura ativa que já estava em cache antes de a tela abrir nem pelo pagamento declarado na URL de retorno", async () => {
    window.history.replaceState({}, "", "/billing/return?status=paid&billingId=bill_123");
    serveBilling({ subscription: [notYet] });
    const client = createTestQueryClient();
    client.setQueryData(["billing-subscription"],ACTIVE_IN_CACHE, { updatedAt: Date.now() - 60_000 });
    renderReturn(client);

    await advance(CHECKOUT_POLL_INTERVAL_MS);

    expect(screen.getByText(WAITING)).toBeInTheDocument();
    expectStayed();
  });

  it("esgotado o tempo, verifica com POST sem corpo e, sem active, avisa que a confirmação chega por e-mail com link para o painel", async () => {
    const calls = serveBilling({ subscription: [notYet], verify: [notYet] });
    renderReturn();

    await verifyAfterTimeout();

    expect(screen.getByText("Ainda não recebemos a confirmação. Avisaremos por e-mail.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /painel/i })).toHaveAttribute("href", "/dashboard");
    expect(calls.filter((call) => call.method === "POST")).toEqual([{ method: "POST", url: VERIFY, body: undefined }]);
    expectStayed();
  });

  it("a verificação que responde active leva ao painel pelo mesmo caminho da consulta", async () => {
    serveBilling({ subscription: [notYet], verify: [active] });
    const client = renderReturn(withCachedMe());

    await verifyAfterTimeout();

    expectWentToDashboard(client);
  });

  it("a verificação recusada por excesso de tentativas mostra a espera do Retry-After, sem dar o pagamento como não recebido", async () => {
    serveBilling({
      subscription: [notYet],
      verify: [() => fakeResponse(429, { code: "TOO_MANY_REQUESTS", message: "Too Many Attempts." }, { "Retry-After": "30" })],
    });
    renderReturn();

    await verifyAfterTimeout();

    expect(screen.getByText(/Aguarde 30 segundos/)).toBeInTheDocument();
    expect(screen.queryByText(/Ainda não recebemos a confirmação/)).not.toBeInTheDocument();
    expectStayed();
  });

  describe("voltando do pagamento de uma troca de plano", () => {
    const pendingUpgrade = {
      checkout_url: "https://app.abacatepay.com/pay/bill_up",
      plan: "profissional",
      interval: "annual",
      created_at: "2026-10-10T11:58:00Z",
    };

    it("não confirma só porque a assinatura está active: espera o plano e o ciclo pagos sem pagamento pendente e então esquece a expectativa", async () => {
      rememberCheckoutExpectation({ plan: "profissional", interval: "annual" });
      const calls = serveBilling({
        subscription: [
          ok(subscriptionWith("active", { plan: "essencial", interval: "annual", pending_checkout: null })),
          ok(subscriptionWith("active", { plan: "profissional", interval: "monthly", pending_checkout: null })),
          ok(subscriptionWith("active", { plan: "profissional", interval: "annual", pending_checkout: pendingUpgrade })),
          ok(subscriptionWith("active", { plan: "profissional", interval: "annual", pending_checkout: null })),
        ],
      });
      const client = renderReturn(withCachedMe());

      for (const read of [1, 2, 3]) {
        await advance(CHECKOUT_POLL_INTERVAL_MS - 1);
        expect(subscriptionReads(calls)).toBe(read);
        expect(screen.getByText(WAITING)).toBeInTheDocument();
        expectStayed();
        await advance(1);
      }

      await waitFor(() => expectWentToDashboard(client));
      expect(subscriptionReads(calls)).toBe(4);
      expect(readCheckoutExpectation()).toBeNull();
    });

    it("com a expectativa gravada ilegível, confirma pela assinatura active como quem não espera troca e descarta o valor", async () => {
      corruptStoredExpectation();
      serveBilling({ subscription: [active] });
      const client = renderReturn(withCachedMe());

      await advance(0);

      await waitFor(() => expectWentToDashboard(client));
      expect(window.sessionStorage).toHaveLength(0);
    });
  });
});
