import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { MyProfileView } from "./MyProfileView";

const PROFILE_PATH = "/api/proxy/api/v1/portal/profile";

const NEUTRAL = "Portal indisponível no momento. Fale com a clínica.";

const PLAN_DATA = /plano|client_portal|profissional/i;

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "client_portal",
  required_plan: "profissional",
};

const TRIAL_EXPIRED_BODY = {
  error: true,
  code: "TRIAL_EXPIRED",
  message: "O período de teste terminou. Seus dados seguem disponíveis para consulta e exportação.",
  deletion_at: "2027-01-10T13:38:48.000000Z",
};

const SERVER_ERROR_BODY = { error: true, code: "SERVER_ERROR", message: "Erro interno." };

const PROFILE = { data: { name: "Ana Souza", email: "ana@exemplo.com", phone: "(11) 98765-4321" } };

function renderProfile() {
  return renderWithProviders(<MyProfileView name="Ana Souza" email="ana@exemplo.com" />);
}

describe("MyProfileView com o portal indisponível", () => {
  it.each([
    { caso: "portal fora do plano", status: 403, body: PLAN_UPGRADE_BODY, text: NEUTRAL },
    { caso: "erro do servidor", status: 500, body: SERVER_ERROR_BODY, text: /Não foi possível carregar o telefone/ },
  ])("na leitura do telefone por $caso mostra a mensagem certa e nenhum dado de plano", async ({ status, body, text }) => {
    mockFetch([{ path: PROFILE_PATH, status, body }]);

    const { container } = renderProfile();

    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(container).not.toHaveTextContent(PLAN_DATA);
  });

  it.each([
    { caso: "teste gratuito encerrado", status: 403, body: TRIAL_EXPIRED_BODY, text: NEUTRAL },
    { caso: "telefone recusado pela validação", status: 422, body: { error: true, code: "VALIDATION_ERROR", message: "Os dados informados são inválidos." }, text: "Os dados informados são inválidos." },
    { caso: "erro do servidor", status: 500, body: SERVER_ERROR_BODY, text: "Não foi possível salvar seus dados. Tente novamente." },
  ])("ao salvar recusado por $caso mostra a mensagem certa e nenhum dado de plano", async ({ status, body, text }) => {
    mockFetch([
      { path: PROFILE_PATH, body: PROFILE },
      { method: "PATCH", path: PROFILE_PATH, status, body },
    ]);

    const { container } = renderProfile();
    const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Salvar telefone" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(text);
    expect(container).not.toHaveTextContent(PLAN_DATA);
  });
});

describe("MyProfileView com e-mail longo", () => {
  it("quebra o e-mail dentro do cartão em vez de alargar a página", async () => {
    const email = "maria.aparecida.dos.santos.oliveira.portal@luxclin.app.br";
    mockFetch([{ path: PROFILE_PATH, body: PROFILE }]);

    renderWithProviders(<MyProfileView name="Ana Souza" email={email} />);

    expect(await screen.findByText(email)).toHaveClass("break-all");
  });
});
