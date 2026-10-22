import { TextEncoder } from "util";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "../../../../tests/support/render";
import { PASSWORD_HINT, PASSWORD_MESSAGES } from "@/shared/lib/password";
import { SetPasswordForm } from "./SetPasswordForm";

Object.assign(globalThis, { TextEncoder });

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=invite-token&email=ana@clinica.com"),
  useRouter: () => ({ push: jest.fn() }),
  unstable_rethrow: () => {},
}));

const VALID_PASSWORD = "Nova#Senha2026";

describe("SetPasswordForm", () => {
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

    await user.type(screen.getByLabelText("Nova senha"), VALID_PASSWORD);
    await user.type(screen.getByLabelText("Confirmar senha"), `${VALID_PASSWORD}x`);
    await user.click(screen.getByRole("button", { name: "Ativar conta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("As senhas não coincidem.");
    expect(screen.getByLabelText("Confirmar senha")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Confirmar senha")).toHaveAccessibleDescription(
      "As senhas não coincidem.",
    );
    expect(screen.getByLabelText("Nova senha")).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByLabelText("Nova senha")).toHaveAccessibleDescription(PASSWORD_HINT);
  });
});
