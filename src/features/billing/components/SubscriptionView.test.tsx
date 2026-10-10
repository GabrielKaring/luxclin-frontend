import { screen, within } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { SubscriptionView } from "./SubscriptionView";

const SUBSCRIPTION_PATH = "/api/proxy/api/v1/billing/subscription";
const CHECKOUT_URL = "https://app.abacatepay.com/pay/bill_9";
const RECEIPT_URL = "https://abacatepay.com/r/1";
const CLINIC_TIMEZONE = "America/Sao_Paulo";
const NEAR_MIDNIGHT_PERIOD_END = "2026-11-10T02:00:00Z";
const NEAR_MIDNIGHT_CHANGE = "2026-12-10T02:00:00Z";
const NEAR_MIDNIGHT_PAYMENT = "2026-10-10T02:30:00Z";
const UNSAFE_URL = "javascript:alert(1)";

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

function renderSubscription(data: unknown) {
  mockFetch([{ path: SUBSCRIPTION_PATH, body: { data } }]);
  renderWithProviders(<SubscriptionView />, { timezone: CLINIC_TIMEZONE });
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

describe("SubscriptionView", () => {
  it("mostra plano, ciclo, situação, próxima cobrança, troca agendada e pagamento pendente, com as datas no fuso da clínica", async () => {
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
    expect(detail("Próxima cobrança")).toBe("09/11/2026");
    expect(screen.queryByText("Acesso até")).not.toBeInTheDocument();

    const change = screen.getByRole("status");
    expect(change).toHaveTextContent("Essencial");
    expect(change).toHaveTextContent(/anual/i);
    expect(change).toHaveTextContent("09/12/2026");

    expect(screen.getByRole("link", { name: "Continuar pagamento" })).toHaveAttribute("href", CHECKOUT_URL);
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

    const receipt = screen.getByRole("link", { name: "Ver recibo" });
    expect(receipt).toHaveAttribute("href", RECEIPT_URL);
    expect(receipt).toHaveAttribute("target", "_blank");
    expect(receipt.getAttribute("rel")?.split(" ")).toEqual(expect.arrayContaining(["noopener", "noreferrer"]));
  });

  it("mostra até quando vai o acesso, no lugar da próxima cobrança, quando a assinatura termina no fim do período", async () => {
    renderSubscription(subscription({ cancel_at_period_end: true }));

    await screen.findByText("Plano", { selector: "dt" });

    expect(detail("Acesso até")).toBe("09/11/2026");
    expect(screen.queryByText("Próxima cobrança")).not.toBeInTheDocument();
  });

  it("omite o ciclo e a data de cobrança que não vieram e avisa que não há pagamentos", async () => {
    renderSubscription(subscription({ interval: null, current_period_end: null }));

    expect(await screen.findByText("Nenhum pagamento registrado ainda.")).toBeInTheDocument();
    expect(detail("Plano")).toBe("Profissional");
    expect(screen.queryByText("Ciclo")).not.toBeInTheDocument();
    expect(screen.queryByText("Próxima cobrança")).not.toBeInTheDocument();
    expect(screen.queryByText("Acesso até")).not.toBeInTheDocument();
  });

  it.each(["canceled", "blocked"])("oferece reativar pelos planos à assinatura %s", async (status) => {
    renderSubscription(subscription({ status }));

    expect(await screen.findByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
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
    renderWithProviders(<SubscriptionView />, { timezone: CLINIC_TIMEZONE });

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByText("Sua clínica ainda não tem assinatura")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ver planos" })).not.toBeInTheDocument();
  });
});
