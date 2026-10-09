import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

const FORGOT_PASSWORD = { method: "POST", path: "/api/proxy/api/v1/auth/forgot-password" };

async function requestLink(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(screen.getByLabelText("E-mail"), email);
  await user.click(screen.getByRole("button", { name: "Enviar link" }));
}

describe("ForgotPasswordForm", () => {
  it("confirma o envio para o e-mail informado e volta ao formulário com ele ao usar outro e-mail", async () => {
    const calls = mockFetch([{ ...FORGOT_PASSWORD, status: 204 }]);
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordForm />);

    await requestLink(user, "ana@clinica.com.br");

    expect(await screen.findByRole("heading", { name: "Confira seu e-mail" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Se houver uma conta para ana@clinica.com.br");
    expect(calls).toEqual([{ method: "POST", url: FORGOT_PASSWORD.path }]);

    await user.click(screen.getByRole("button", { name: "Usar outro e-mail" }));

    expect(screen.getByLabelText("E-mail")).toHaveValue("ana@clinica.com.br");
    expect(screen.getByRole("button", { name: "Enviar link" })).toBeEnabled();
  });

  it("mostra a espera e mantém o formulário quando o envio é limitado por tentativas", async () => {
    mockFetch([{ ...FORGOT_PASSWORD, status: 429, body: { code: "TOO_MANY_REQUESTS" } }]);
    const user = userEvent.setup();
    renderWithProviders(<ForgotPasswordForm />);

    await requestLink(user, "ana@clinica.com.br");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Muitas tentativas. Aguarde 1 minuto antes de tentar de novo.",
    );
    expect(screen.queryByRole("heading", { name: "Confira seu e-mail" })).not.toBeInTheDocument();
  });
});
