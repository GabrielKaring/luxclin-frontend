import { TextEncoder } from "util";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ResetPasswordForm } from "./ResetPasswordForm";

Object.assign(globalThis, { TextEncoder });

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=reset-token"),
  unstable_rethrow: () => {},
}));

const toastSuccess = jest.fn();
jest.mock("sonner", () => ({ toast: { success: (...args: unknown[]) => toastSuccess(...args) } }));

// Dublê da server action: não apaga cookie nem redireciona; só registra que o encerramento da sessão foi pedido.
const signOutAction = jest.fn();
jest.mock("../actions", () => ({
  signOutAction: (...args: unknown[]) => signOutAction(...args),
}));

const RESET_PASSWORD = { method: "POST", path: "/api/proxy/api/v1/auth/reset-password" };
const NEW_PASSWORD = "Nova#Senha2026";

async function submitNewPassword(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nova senha"), NEW_PASSWORD);
  await user.type(screen.getByLabelText("Confirmar senha"), NEW_PASSWORD);
  await user.click(screen.getByRole("button", { name: "Salvar nova senha" }));
}

beforeEach(() => {
  toastSuccess.mockReset();
  signOutAction.mockReset();
});

describe("ResetPasswordForm", () => {
  it("troca o formulário pelo aviso de link morto quando a API recusa o token", async () => {
    mockFetch([
      {
        ...RESET_PASSWORD,
        status: 422,
        body: { code: "VALIDATION_ERROR", details: { token: ["Link expirado ou já usado."] } },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await submitNewPassword(user);

    expect(await screen.findByRole("heading", { name: "Link não vale mais" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Link expirado ou já usado.");
    expect(screen.getByRole("link", { name: "Solicitar novo link" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByLabelText("Nova senha")).not.toBeInTheDocument();
  });

  it("mostra no campo de senha a recusa da API à nova senha", async () => {
    mockFetch([
      {
        ...RESET_PASSWORD,
        status: 422,
        body: { code: "VALIDATION_ERROR", details: { password: ["Esta senha apareceu em vazamentos."] } },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await submitNewPassword(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Esta senha apareceu em vazamentos.");
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("aria-invalid", "true");
  });

  it("no erro 5xx ignora os details do corpo e mostra o aviso geral, sem erro de campo nem link morto", async () => {
    mockFetch([
      {
        ...RESET_PASSWORD,
        status: 500,
        body: {
          code: "SERVER_ERROR",
          details: { token: ["SQLSTATE[08006] token lookup"], password: ["SQLSTATE[08006] hash"] },
        },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await submitNewPassword(user);

    expect(
      await screen.findByText("Não foi possível redefinir a senha agora. Tente novamente em instantes."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/SQLSTATE/)).not.toBeInTheDocument();
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("aria-invalid", "false");
  });

  it("redefine com o token do link, avisa o sucesso e encerra a sessão do dispositivo", async () => {
    mockFetch([{ ...RESET_PASSWORD, status: 204 }]);
    const user = userEvent.setup();
    renderWithProviders(<ResetPasswordForm />);

    await submitNewPassword(user);

    expect(await screen.findByRole("button", { name: "Salvando..." })).toBeDisabled();
    const [, init] = jest.mocked(globalThis.fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body))).toEqual({
      token: "reset-token",
      password: NEW_PASSWORD,
      password_confirmation: NEW_PASSWORD,
    });
    expect(toastSuccess).toHaveBeenCalledWith("Senha redefinida com sucesso. Entre com a nova senha.");
    expect(signOutAction).toHaveBeenCalledTimes(1);
  });
});
