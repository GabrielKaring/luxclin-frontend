import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { LoginForm } from "./LoginForm";

// Dublê da server action: devolve o resultado já traduzido. Não exercita a leitura do status e do
// `code` da API nem o redirect do sucesso, que acontecem no servidor.
const signInAction = jest.fn();
jest.mock("../actions", () => ({
  signInAction: (...args: unknown[]) => signInAction(...args),
}));

const VALID_LOGIN = { email: "ana@clinica.com.br", password: "segredo123" };

async function submitLogin(user: ReturnType<typeof userEvent.setup>, login = VALID_LOGIN) {
  await user.type(screen.getByLabelText("E-mail"), login.email);
  await user.type(screen.getByLabelText("Senha"), login.password);
  await user.click(screen.getByRole("button", { name: "Entrar" }));
}

beforeEach(() => {
  signInAction.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("LoginForm", () => {
  it("exibe os erros de validação e não chama o login com os campos inválidos", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByText("E-mail inválido")).toBeInTheDocument();
    expect(screen.getByText("A senha deve ter no mínimo 8 caracteres")).toBeInTheDocument();
    expect(signInAction).not.toHaveBeenCalled();
  });

  it.each([
    ["credenciais inválidas", () => Promise.resolve({ success: false, code: "INVALID_CREDENTIALS" }), "E-mail ou senha incorretos."],
    ["falha de rede", () => Promise.reject(new Error("fetch failed")), "Não foi possível falar com o servidor. Verifique a conexão e tente de novo."],
  ])("mostra o alerta de %s pelo código da falha", async (_case, outcome, message) => {
    signInAction.mockImplementation(outcome);
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await submitLogin(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(signInAction).toHaveBeenCalledWith(VALID_LOGIN);
  });

  it("oferece novo link de redefinição quando a conta está travada", async () => {
    signInAction.mockResolvedValue({ success: false, code: "ACCOUNT_LOCKED" });
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await submitLogin(user);

    expect(await screen.findByText(/A conta foi travada/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Solicitar novo link" })).toBeInTheDocument();
  });

  it("trava o envio e mostra a espera quando há tentativas demais", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2026-10-09T12:00:00Z"));
    signInAction.mockResolvedValue({ success: false, code: "TOO_MANY_REQUESTS", retryAfter: 42 });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<LoginForm />);

    await submitLogin(user);

    expect(await screen.findByText(/Muitas tentativas seguidas/)).toBeInTheDocument();
    expect(screen.getByText(/tentar novamente em 42 segundos/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeDisabled();
  });

  it("alterna a senha entre oculta e visível pelo botão do campo", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);
    const password = screen.getByLabelText("Senha");

    await waitFor(() => expect(screen.getByRole("button", { name: "Mostrar senha" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Mostrar senha" }));

    expect(password).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Ocultar senha" }));

    expect(password).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Mostrar senha" })).toBeInTheDocument();
  });

  it("pinta o link de recuperar a senha com o token de ação, não com o rosé primary", () => {
    renderWithProviders(<LoginForm />);

    const link = screen.getByRole("link", { name: "Esqueci a senha" });
    expect(link).toHaveClass("text-action");
    expect(link).not.toHaveClass("text-primary-600");
  });

  it("com toque dá 44px de altura ao link de recuperar a senha, sem mudar a altura com mouse", () => {
    renderWithProviders(<LoginForm />);

    const link = screen.getByRole("link", { name: "Esqueci a senha" });
    expect(link).toHaveClass("pointer-coarse:leading-11");
    expect(link).not.toHaveClass("leading-11");
  });
});
