import { TextEncoder } from "util";
import type { ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { QueryClientProvider } from "@tanstack/react-query";
import { createTestQueryClient } from "../../../../tests/support/render";
import { LoginForm } from "./LoginForm";
import { ForgotPasswordForm } from "./ForgotPasswordForm";
import { ResetPasswordForm } from "./ResetPasswordForm";
import { RegisterClinicFlow } from "./RegisterClinicFlow";

Object.assign(globalThis, { TextEncoder });

jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("token=reset-token"),
  unstable_rethrow: () => {},
}));

jest.mock("../actions", () => ({
  signInAction: jest.fn(),
  signOutAction: jest.fn(),
}));

function serverHtml(ui: ReactElement): Document {
  const html = renderToString(
    <QueryClientProvider client={createTestQueryClient()}>{ui}</QueryClientProvider>,
  );
  return new DOMParser().parseFromString(html, "text/html");
}

describe("formulários de acesso no HTML do servidor", () => {
  it.each([
    ["login", <LoginForm key="login" />],
    ["esqueci a senha", <ForgotPasswordForm key="forgot" />],
    ["nova senha", <ResetPasswordForm key="reset" />],
    ["cadastro da clínica", <RegisterClinicFlow key="register" copyrightYear={2031} />],
  ])("o de %s envia por POST e chega com o envio travado até hidratar", (_name, ui) => {
    const doc = serverHtml(ui);
    const form = doc.querySelector("form");

    expect(form?.getAttribute("method")).toBe("post");
    expect(form?.querySelector('button[type="submit"]')).toHaveProperty("disabled", true);
  });
});
