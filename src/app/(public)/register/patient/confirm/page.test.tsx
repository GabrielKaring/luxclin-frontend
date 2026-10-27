import { TextEncoder } from "util";
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PatientConfirmPage from "./page";
import { renderWithProviders } from "../../../../../../tests/support/render";

const confirmPatientRegistrationAction = jest.fn();
jest.mock("../../../../../features/auth/actions", () => ({
  confirmPatientRegistrationAction: (...args: unknown[]) => confirmPatientRegistrationAction(...args),
}));

Object.assign(globalThis, { TextEncoder });

const replace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: jest.fn() }),
}));

const TOKEN = "Ab3".repeat(21) + "x";
const PASSWORD = "Senha@Forte1";
const SUBMIT = "Concluir cadastro";
const REFUSAL =
  "Não foi possível concluir o cadastro com este link. Faça o cadastro de novo ou procure a clínica.";

async function renderPage(token?: string) {
  const page = await PatientConfirmPage({
    searchParams: Promise.resolve(token === undefined ? {} : { token }),
  });
  return renderWithProviders(page);
}

function setupUser() {
  return userEvent.setup({ advanceTimers: (ms) => jest.advanceTimersByTime(ms) });
}

async function definePassword(user: ReturnType<typeof setupUser>, password = PASSWORD) {
  await user.type(screen.getByLabelText("Senha"), password);
  await user.type(screen.getByLabelText("Confirmar senha"), password);
  await user.click(screen.getByRole("button", { name: SUBMIT }));
}

beforeEach(() => {
  jest.useFakeTimers();
  confirmPatientRegistrationAction.mockReset();
  replace.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("confirmação do cadastro do paciente pelo link do e-mail", () => {
  it("sem token, mostra o link como inválido, sem formulário de senha, e oferece o login", async () => {
    await renderPage();

    expect(screen.getByText(/Este link está incompleto/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Já tenho conta — entrar" })).toHaveAttribute("href", "/login");
  });

  it("sem token, esconde a volta para o login de baixo quando o próprio aviso já leva ao login", async () => {
    await renderPage();

    const content = screen.getByRole("main").querySelector('[class~="group/auth-content"]');
    const noticeLogin = screen.getByRole("link", { name: "Já tenho conta — entrar" });
    const backBelowForm = within(screen.getByRole("main")).getByRole("link", { name: "Voltar para o login" });

    expect(content).toContainElement(noticeLogin);
    expect(noticeLogin).toHaveAttribute("data-login-link");
    expect(content).toContainElement(
      backBelowForm.closest<HTMLElement>('[class~="group-has-[[data-login-link]]/auth-content:hidden"]'),
    );
  });

  it("envia o token do link com a senha e entra no portal quando a sessão é criada", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({ status: "ok" });
    const user = setupUser();
    await renderPage(TOKEN);

    await definePassword(user);

    expect(await screen.findByRole("button", { name: "Entrando no portal..." })).toBeDisabled();
    expect(confirmPatientRegistrationAction).toHaveBeenCalledWith({
      token: TOKEN,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    expect(replace).toHaveBeenCalledWith("/portal");
  });

  it("na recusa do link, mostra a mensagem do backend e as saídas para o login e a senha esquecida, sem o formulário", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({ status: "link-refused", message: REFUSAL });
    const user = setupUser();
    await renderPage(TOKEN);

    await definePassword(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(REFUSAL);
    expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Já tenho conta — entrar" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Esqueci a senha" })).toHaveAttribute("href", "/forgot-password");
    expect(replace).not.toHaveBeenCalled();
  });

  it("mostra no campo de senha o erro de política devolvido pelo backend", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({
      status: "invalid-fields",
      fields: { password: "Esta senha apareceu em um vazamento de dados." },
    });
    const user = setupUser();
    await renderPage(TOKEN);

    await definePassword(user);

    expect(await screen.findByText("Esta senha apareceu em um vazamento de dados.")).toBeInTheDocument();
    expect(screen.getByLabelText("Senha")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: SUBMIT })).toBeEnabled();
  });

  it("avisa das tentativas em excesso com a contagem do Retry-After e trava o envio até o prazo acabar", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({ status: "throttled", retryAfter: 45 });
    const user = setupUser();
    await renderPage(TOKEN);

    await definePassword(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Você poderá tentar novamente em 45 segundos.");
    expect(screen.getByRole("button", { name: SUBMIT })).toBeDisabled();

    act(() => jest.advanceTimersByTime(44_000));
    expect(screen.getByRole("button", { name: SUBMIT })).toBeDisabled();

    act(() => jest.advanceTimersByTime(1_000));
    expect(screen.getByRole("button", { name: SUBMIT })).toBeEnabled();
  });

  it("avisa que o serviço está indisponível e mantém o formulário para tentar de novo", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({ status: "unavailable" });
    const user = setupUser();
    await renderPage(TOKEN);

    await definePassword(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível concluir o cadastro agora. Tente novamente em instantes.",
    );
    expect(screen.getByRole("button", { name: SUBMIT })).toBeEnabled();
    expect(replace).not.toHaveBeenCalled();
  });
});
