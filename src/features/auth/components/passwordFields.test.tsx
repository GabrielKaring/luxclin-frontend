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
  useSearchParams: () =>
    new URLSearchParams("token=reset-token&email=ana@clinica.com"),
  useRouter: () => ({
    replace: jest.fn(),
    push: jest.fn(),
    refresh: jest.fn(),
  }),
  unstable_rethrow: () => {},
}));

jest.mock("../actions", () => ({
  signOutAction: jest.fn(),
}));

const emailChangeForm = (
  <EmailChangeForm
    key="email-change"
    hasPending={false}
    waitSeconds={0}
    throttled={false}
    onAttempt={jest.fn()}
    onThrottled={jest.fn()}
  />
);

describe("campos de senha dos formulários", () => {
  it.each<[string, ReactElement, [string, string][]]>([
    [
      "nova senha",
      <ResetPasswordForm key="reset" />,
      [
        ["Nova senha", "new-password"],
        ["Confirmar senha", "new-password"],
      ],
    ],
    [
      "definir senha",
      <SetPasswordForm key="set" />,
      [
        ["Nova senha", "new-password"],
        ["Confirmar senha", "new-password"],
      ],
    ],
    [
      "troca de senha",
      <ChangePasswordForm key="change" />,
      [
        ["Senha atual para trocar a senha", "current-password"],
        ["Nova senha", "new-password"],
        ["Confirmar nova senha", "new-password"],
      ],
    ],
    [
      "troca de e-mail",
      emailChangeForm,
      [["Senha atual para trocar o e-mail", "current-password"]],
    ],
    [
      "senha do convite",
      <PasswordStep key="onboarding" />,
      [
        ["Senha", "new-password"],
        ["Confirmar senha", "new-password"],
      ],
    ],
  ])(
    "o de %s acha cada campo de senha pelo nome acessível, com o autocomplete do seu propósito e sem texto antes da digitação",
    (_name, ui, expected) => {
      const { container } = renderWithProviders(ui);

      const fields = expected.map(([name]) => screen.getByLabelText(name));

      expect(fields.map((field) => field.getAttribute("type"))).toEqual(
        expected.map(() => "password"),
      );
      expect(fields.map((field) => field.getAttribute("autocomplete"))).toEqual(
        expected.map(([, autoComplete]) => autoComplete),
      );
      expect(container.querySelectorAll('input[type="password"]')).toHaveLength(
        expected.length,
      );
      expect(
        container.querySelectorAll('input[type="password"][placeholder]'),
      ).toHaveLength(0);
    },
  );

  it("na tela de segurança os dois campos mostram o rótulo Senha atual e cada um tem nome acessível próprio", () => {
    renderWithProviders(
      <>
        {emailChangeForm}
        <ChangePasswordForm />
      </>,
    );

    const emailField = screen.getByLabelText(
      "Senha atual para trocar o e-mail",
    );
    const passwordField = screen.getByLabelText(
      "Senha atual para trocar a senha",
    );
    const visibleLabels = screen.getAllByText("Senha atual", {
      selector: "label",
    });

    expect(emailField).not.toBe(passwordField);
    expect(
      visibleLabels.map((label) => label.getAttribute("for")).sort(),
    ).toEqual([emailField.id, passwordField.id].sort());
  });
});
