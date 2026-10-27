import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { MyAppointmentsView } from "./MyAppointmentsView";
import { MyHistoryTimeline } from "./MyHistoryTimeline";
import { MyProfileView } from "./MyProfileView";
import { PortalHome } from "./PortalHome";

const NEUTRAL = "Portal indisponível no momento. Fale com a clínica.";

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message: NEUTRAL,
  status: "blocked",
};

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "client_portal",
  required_plan: "profissional",
};

const PLAN_DATA = /plano|client_portal|profissional/i;

describe("portal do paciente com a clínica indisponível", () => {
  it.each([
    { caso: "clínica bloqueada", status: 403, body: CLINIC_ACCESS_BLOCKED_BODY, text: NEUTRAL },
    { caso: "portal fora do plano", status: 403, body: PLAN_UPGRADE_BODY, text: NEUTRAL },
    { caso: "erro do servidor", status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." }, text: /Verifique a conexão/ },
  ])("na $caso o início mostra a mensagem certa e nenhum dado de plano", async ({ status, body, text }) => {
    mockFetch([{ path: "/api/proxy/api/v1/portal/appointments?scope=upcoming", status, body }]);

    const { container } = renderWithProviders(<PortalHome />);

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(container).not.toHaveTextContent(PLAN_DATA);
  });

  it.each([
    { tela: "Meus agendamentos", ui: <MyAppointmentsView /> },
    { tela: "Meu histórico", ui: <MyHistoryTimeline /> },
  ])("em $tela com o portal fora do plano mostra a mensagem neutra e nenhum dado de plano", async ({ ui }) => {
    mockFetch([{ path: "/api/proxy/api/v1/portal/appointments", status: 403, body: PLAN_UPGRADE_BODY }]);

    const { container } = renderWithProviders(ui);

    expect(await screen.findByText(NEUTRAL)).toBeInTheDocument();
    expect(container).not.toHaveTextContent(PLAN_DATA);
  });
});

describe("títulos do portal do paciente", () => {
  it.each([
    { titulo: "Seus agendamentos", ui: <MyAppointmentsView /> },
    { titulo: "Seu histórico", ui: <MyHistoryTimeline /> },
    { titulo: "Seu perfil", ui: <MyProfileView name="Ana Souza" email="ana@exemplo.com" /> },
  ])("a tela fala com o paciente em segunda pessoa: $titulo", async ({ titulo, ui }) => {
    mockFetch([]);

    renderWithProviders(ui);

    expect(await screen.findByRole("heading", { level: 1, name: titulo })).toBeInTheDocument();
  });
});
