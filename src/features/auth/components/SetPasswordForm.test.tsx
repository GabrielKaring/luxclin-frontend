import { TextEncoder } from "util";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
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
});
