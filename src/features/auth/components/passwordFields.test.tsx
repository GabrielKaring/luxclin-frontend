import { TextEncoder } from "util";
import type { ReactElement } from "react";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../tests/support/render";
import { PasswordStep } from "@/features/onboarding/components/PasswordStep";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { EmailChangeForm } from "./EmailChangeForm";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { SetPasswordForm } from "./SetPasswordForm";

Object.assign(globalThis, { TextEncoder });

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=reset-token&email=ana@clinica.com"),
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn() }),
  unstable_rethrow: () => {},
}));

jest.mock("../actions", () => ({
  signOutAction: jest.fn(),
}));

describe("campos de senha dos formulários", () => {
  it.each<[string, ReactElement, string[]]>([
    ["nova senha", <ResetPasswordForm key="reset" />, ["Nova senha", "Confirmar senha"]],
    ["definir senha", <SetPasswordForm key="set" />, ["Nova senha", "Confirmar senha"]],
    [
      "troca de senha",
      <ChangePasswordForm key="change" />,
      ["Senha atual", "Nova senha", "Confirmar nova senha"],
    ],
    [
      "troca de e-mail",
      <EmailChangeForm
        key="email-change"
        hasPending={false}
        waitSeconds={0}
        throttled={false}
        onAttempt={jest.fn()}
        onThrottled={jest.fn()}
      />,
      ["Senha atual"],
    ],
    ["senha do convite", <PasswordStep key="onboarding" />, ["Senha", "Confirmar senha"]],
  ])("o de %s acha cada campo de senha pelo rótulo e nenhum mostra texto antes da digitação", (_name, ui, labels) => {
    const { container } = renderWithProviders(ui);

    const fields = labels.map((label) => screen.getByLabelText(label));

    expect(fields.map((field) => field.getAttribute("type"))).toEqual(labels.map(() => "password"));
    expect(container.querySelectorAll('input[type="password"]')).toHaveLength(labels.length);
    expect(container.querySelectorAll('input[type="password"][placeholder]')).toHaveLength(0);
  });
});
