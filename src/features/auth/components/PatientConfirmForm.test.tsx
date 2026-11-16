import { TextEncoder } from "util";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { PatientConfirmForm } from "./PatientConfirmForm";

const confirmPatientRegistrationAction = jest.fn();
jest.mock("../actions", () => ({
  confirmPatientRegistrationAction: (...args: unknown[]) => confirmPatientRegistrationAction(...args),
}));

Object.assign(globalThis, { TextEncoder });

const replace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: jest.fn() }),
}));

const TOKEN = "Ab3".repeat(21) + "x";
const PASSWORD = "Senha@Forte1";

beforeEach(() => {
  confirmPatientRegistrationAction.mockReset();
  replace.mockReset();
});

describe("PatientConfirmForm", () => {
  it("com o cadastro aguardando a clínica, avisa que o acesso será liberado por e-mail, sem formulário e sem entrar no portal", async () => {
    confirmPatientRegistrationAction.mockResolvedValue({ status: "pending-approval" });
    const user = userEvent.setup();
    renderWithProviders(<PatientConfirmForm token={TOKEN} />);

    await user.type(screen.getByLabelText("Senha"), PASSWORD);
    await user.type(screen.getByLabelText("Confirmar senha"), PASSWORD);
    await user.click(screen.getByRole("button", { name: "Concluir cadastro" }));

    expect(confirmPatientRegistrationAction).toHaveBeenCalledWith({
      token: TOKEN,
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    expect(
      await screen.findByText(/Cadastro recebido: a clínica vai liberar seu acesso e avisaremos por e-mail/),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Senha")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
