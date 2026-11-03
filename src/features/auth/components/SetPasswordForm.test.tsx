import { TextEncoder } from "util";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PASSWORD_HINT, PASSWORD_MESSAGES } from "@/shared/lib/password";
import { SetPasswordForm } from "./SetPasswordForm";

Object.assign(globalThis, { TextEncoder });

let query = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const EXPIRED_LINK = "Este link venceu ou já foi usado. Peça a quem te convidou para reenviar o convite.";
const SET_PASSWORD = { method: "POST", path: "/api/proxy/api/v1/auth/set-password" };
const NEW_PASSWORD = "Nova#Senha2026";

async function submitNewPassword(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nova senha"), NEW_PASSWORD);
  await user.type(screen.getByLabelText("Confirmar senha"), NEW_PASSWORD);
  await user.click(screen.getByRole("button", { name: "Ativar conta" }));
}

beforeEach(() => {
  jest.clearAllMocks();
  query = "token=convite&email=bia%40clinica.com";
});

describe("SetPasswordForm", () => {
  it("o título Definir senha é o único h1 da tela", () => {
    renderWithProviders(<SetPasswordForm />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([
      "Definir senha",
    ]);
  });

  it("antes do envio a senha é descrita só pela dica e a confirmação não tem descrição", () => {
    renderWithProviders(<SetPasswordForm />);

    const password = screen.getByLabelText("Nova senha");
    const confirm = screen.getByLabelText("Confirmar senha");

    expect(password).toHaveAttribute("aria-invalid", "false");
    expect(password).toHaveAccessibleDescription(PASSWORD_HINT);
    expect(confirm).toHaveAttribute("aria-invalid", "false");
    expect(confirm).not.toHaveAttribute("aria-describedby");
  });

  it("enviado vazio marca os dois campos como inválidos e cada um é descrito pelo próprio erro anunciado", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SetPasswordForm />);

    await user.click(screen.getByRole("button", { name: "Ativar conta" }));

    const alerts = await screen.findAllByRole("alert");
    const password = screen.getByLabelText("Nova senha");
    const confirm = screen.getByLabelText("Confirmar senha");

    expect(alerts.map((alert) => alert.textContent)).toEqual([
      PASSWORD_MESSAGES.min,
      "Confirme a senha",
    ]);
    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAccessibleDescription(`${PASSWORD_HINT} ${PASSWORD_MESSAGES.min}`);
    expect(confirm).toHaveAttribute("aria-invalid", "true");
    expect(confirm).toHaveAccessibleDescription("Confirme a senha");
  });

  it("com a confirmação diferente só a confirmação fica inválida e descrita pelo erro de divergência", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SetPasswordForm />);

    await user.type(screen.getByLabelText("Nova senha"), NEW_PASSWORD);
    await user.type(screen.getByLabelText("Confirmar senha"), `${NEW_PASSWORD}x`);
    await user.click(screen.getByRole("button", { name: "Ativar conta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("As senhas não coincidem.");
    expect(screen.getByLabelText("Confirmar senha")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Confirmar senha")).toHaveAccessibleDescription(
      "As senhas não coincidem.",
    );
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Nova senha")).toHaveAccessibleDescription(PASSWORD_HINT);
  });

  it.each(["email=bia%40clinica.com", "token=convite"])("com o link incompleto (%s) avisa que o link venceu", (incomplete) => {
    query = incomplete;
    mockFetch([]);

    renderWithProviders(<SetPasswordForm />);

    expect(screen.getByText(EXPIRED_LINK)).toBeInTheDocument();
    expect(screen.queryByLabelText("Nova senha")).not.toBeInTheDocument();
  });

  it("avisa que o link venceu quando a API recusa o token", async () => {
    mockFetch([
      {
        ...SET_PASSWORD,
        status: 422,
        body: { code: "VALIDATION_ERROR", details: { token: ["Link inválido ou expirado. Solicite um novo convite."] } },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<SetPasswordForm />);

    await submitNewPassword(user);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(EXPIRED_LINK));
  });

  it("recusa da API à senha continua mostrando o motivo da API, não o aviso de link vencido", async () => {
    mockFetch([
      {
        ...SET_PASSWORD,
        status: 422,
        body: { code: "VALIDATION_ERROR", details: { password: ["Esta senha apareceu em vazamentos."] } },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<SetPasswordForm />);

    await submitNewPassword(user);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Esta senha apareceu em vazamentos."));
  });

  it.each([
    {
      caso: "sem conexão",
      failure: new TypeError("Failed to fetch"),
      message: "Não foi possível falar com o servidor. Verifique a conexão.",
    },
    {
      caso: "com a chamada interrompida",
      failure: new DOMException("The operation was aborted.", "AbortError"),
      message: "Não foi possível definir a senha. Tente de novo.",
    },
  ])("$caso avisa por toast de erro e deixa Ativar conta habilitado para tentar de novo", async ({ failure, message }) => {
    globalThis.fetch = jest.fn().mockRejectedValue(failure) as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<SetPasswordForm />);

    await submitNewPassword(user);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message));
    expect(screen.getByRole("button", { name: "Ativar conta" })).toBeEnabled();
    expect(toast.success).not.toHaveBeenCalled();
  });
});
