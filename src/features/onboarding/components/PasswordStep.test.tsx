import { TextEncoder } from "util";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { PASSWORD_HINT } from "@/shared/lib/password";
import { PasswordStep } from "./PasswordStep";

Object.assign(globalThis, { TextEncoder });

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));

describe("passo de definir a senha", () => {
  it("antes do envio a senha é descrita só pela dica e a confirmação não tem descrição", () => {
    renderWithProviders(<PasswordStep />);

    const password = screen.getByLabelText("Senha");
    const confirm = screen.getByLabelText("Confirmar senha");

    expect(password).toHaveAttribute("aria-invalid", "false");
    expect(password).toHaveAccessibleDescription(PASSWORD_HINT);
    expect(confirm).toHaveAttribute("aria-invalid", "false");
    expect(confirm).not.toHaveAttribute("aria-describedby");
  });

  it("enviado vazio descreve a senha pela dica seguida do próprio erro anunciado", async () => {
    const user = userEvent.setup();
    renderWithProviders(<PasswordStep />);

    await user.click(screen.getByRole("button", { name: "Continuar" }));

    const [passwordError] = await screen.findAllByRole("alert");
    const password = screen.getByLabelText("Senha");

    expect(password).toHaveAttribute("aria-invalid", "true");
    expect(password).toHaveAccessibleDescription(`${PASSWORD_HINT} ${passwordError.textContent}`);
  });
});
