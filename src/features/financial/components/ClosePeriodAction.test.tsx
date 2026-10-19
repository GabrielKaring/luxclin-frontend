import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import type { CommissionTotals } from "@/shared/types/financial";
import { fakeResponse } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClosePeriodAction } from "./ClosePeriodAction";

const OPEN_TOTALS: CommissionTotals = {
  period: "2026-09",
  total_amount: 1250,
  commissions_count: 4,
  period_status: "open",
  paid_at: null,
};

const OWNER: ClinicBilling = { canManage: true, contactName: "Marta Ribeiro" };
const TEAM: ClinicBilling = { canManage: false, contactName: "Marta Ribeiro" };

const TRIAL_EXPIRED_BODY = {
  error: true,
  code: "TRIAL_EXPIRED",
  message: "O período de teste terminou. Seus dados seguem disponíveis para consulta e exportação.",
  deletion_at: "2027-01-10T13:38:48.000000Z",
};

const SUBSCRIPTION_INACTIVE_BODY = {
  error: true,
  code: "SUBSCRIPTION_INACTIVE",
  message:
    "A assinatura da clínica não está ativa. Seus dados seguem disponíveis para consulta e exportação até o bloqueio.",
  status: "suspended",
  blocked_at: "2026-11-09T13:38:48.000000Z",
};

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message:
    "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
  status: "blocked",
};

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

async function closeRefusedWith(status: number, body: unknown, billing: ClinicBilling) {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === "POST" && String(input).endsWith("/api/proxy/api/v1/commissions/close")
      ? fakeResponse(status, body)
      : fakeResponse(404, { code: "NOT_FOUND", message: "sem dublê" }),
  ) as typeof fetch;

  renderWithProviders(
    <ClinicBillingProvider billing={billing}>
      <ClosePeriodAction period="2026-09" totals={OPEN_TOTALS} />
      <Toaster />
    </ClinicBillingProvider>,
  );

  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Fechar período" }));
  const dialog = await screen.findByRole("dialog");
  await user.click(within(dialog).getByRole("button", { name: "Fechar período" }));
}

describe("ClosePeriodAction com o fechamento recusado", () => {
  it.each([
    { code: "TRIAL_EXPIRED", body: TRIAL_EXPIRED_BODY, text: /somente leitura/, link: "Assinar", href: "/billing/plans" },
    { code: "SUBSCRIPTION_INACTIVE suspensa", body: SUBSCRIPTION_INACTIVE_BODY, text: /somente leitura/, link: "Regularizar", href: "/billing/plans" },
    { code: "SUBSCRIPTION_INACTIVE cancelada", body: { ...SUBSCRIPTION_INACTIVE_BODY, status: "canceled" }, text: /somente leitura/, link: "Reativar", href: "/billing/plans" },
    { code: "CLINIC_ACCESS_BLOCKED", body: CLINIC_ACCESS_BLOCKED_BODY, text: /bloqueado/, link: "Reativar", href: "/billing/plans" },
    { code: "PLAN_UPGRADE_REQUIRED", body: PLAN_UPGRADE_BODY, text: /plano atual/, link: "Ver planos", href: "/billing/plans" },
  ])("por $code mostra ao owner o motivo e o caminho para $link", async ({ body, text, link, href }) => {
    await closeRefusedWith(403, body, OWNER);

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", href);
    expect(screen.queryByText(/Não foi possível fechar o período/)).not.toBeInTheDocument();
  });

  it("por clínica em somente leitura mostra à equipe o responsável pela assinatura, sem link", async () => {
    await closeRefusedWith(403, SUBSCRIPTION_INACTIVE_BODY, TEAM);

    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByText(/Fale com Marta Ribeiro/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it.each([
    { caso: "sem permissão", status: 403, body: { error: true, code: "FORBIDDEN", message: "Acesso negado." }, text: "Você não tem permissão para fechar o período." },
    { caso: "erro do servidor", status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." }, text: "Não foi possível fechar o período. Tente novamente." },
    { caso: "erro do servidor com corpo null", status: 500, body: null, text: "Não foi possível fechar o período. Tente novamente." },
  ])("por $caso mantém a mensagem do fechamento, sem caminho da assinatura", async ({ status, body, text }) => {
    await closeRefusedWith(status, body, OWNER);

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
