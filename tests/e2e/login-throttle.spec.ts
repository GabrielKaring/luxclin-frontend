import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

const WAIT_SECONDS = 45;

async function submitLogin(
  page: Page,
  email: string,
  password = "password",
): Promise<void> {
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("espera curta do 429 trava o botão, persiste na tela e se solta sozinha no fim", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/login");

  await submitLogin(page, `espera-${WAIT_SECONDS}@luxclin.app.br`);

  const waitAlert = page
    .getByRole("alert")
    .filter({ hasText: "Muitas tentativas seguidas." });
  const submitButton = page.getByRole("button", { name: "Entrar" });

  await expect(waitAlert).toBeVisible();
  await expect(waitAlert).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS} segundos.`,
  );
  await expect(submitButton).toBeDisabled();

  await page.clock.runFor(15_000);
  await expect(waitAlert).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS - 15} segundos.`,
  );
  await expect.soft(submitButton).toBeDisabled();

  await page.clock.runFor(30_000);
  await expect(waitAlert).toContainText("Você já pode tentar novamente.");
  await expect(waitAlert).not.toContainText("Você poderá tentar novamente em");
  await expect(submitButton).toBeEnabled();
});

test("espera longa do 429 é anunciada em minutos", async ({ page }) => {
  await page.clock.install();
  await page.goto("/login");

  await submitLogin(page, "espera-900@luxclin.app.br");

  const waitAlert = page
    .getByRole("alert")
    .filter({ hasText: "Muitas tentativas seguidas." });

  await expect(waitAlert).toContainText(
    "Você poderá tentar novamente em 15 minutos.",
  );
  await expect(waitAlert).not.toContainText("segundos");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
});

test("429 sem Retry-After anuncia a espera padrão de 1 minuto e trava o botão", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/login");

  await submitLogin(page, "espera-bruta@luxclin.app.br");

  const waitAlert = page
    .getByRole("alert")
    .filter({ hasText: "Muitas tentativas seguidas." });

  await expect(waitAlert).toContainText(
    "Você poderá tentar novamente em 1 minuto.",
  );
  await expect.soft(waitAlert).not.toContainText("Você já pode tentar novamente.");
  await expect.soft(page.getByRole("button", { name: "Entrar" })).toBeDisabled();

  await page.clock.runFor(59_000);
  await expect(waitAlert).toContainText("Você poderá tentar novamente em 1 segundo.");

  await page.clock.runFor(1_000);
  await expect(waitAlert).toContainText("Você já pode tentar novamente.");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeEnabled();
});

test("Retry-After imprestável no 429 cai na espera padrão, sem espera zero nem NaN na tela", async ({
  page,
}) => {
  await page.clock.install();

  for (const header of ["0", "-5", "logo"]) {
    await page.goto("/login");

    await submitLogin(page, `espera-bruta-${header}@luxclin.app.br`);

    const waitAlert = page
      .getByRole("alert")
      .filter({ hasText: "Muitas tentativas seguidas." });

    await expect(waitAlert).toContainText(
      "Você poderá tentar novamente em 1 minuto.",
    );
    await expect.soft(waitAlert).not.toContainText("NaN");
    await expect.soft(waitAlert).not.toContainText("Você já pode tentar novamente.");
    await expect.soft(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
  }
});

test("recusa por credencial deixa tentar de novo; conta travada só informa", async ({
  page,
}) => {
  await page.goto("/login");

  await submitLogin(page, "admin@luxclin.app.br", "senhaerrada");

  const submitButton = page.getByRole("button", { name: "Entrar" });
  const credentialAlert = page
    .getByRole("alert")
    .filter({ hasText: "E-mail ou senha incorretos." });

  await expect(credentialAlert).toBeVisible();
  await expect.soft(submitButton).toBeEnabled();

  await submitLogin(page, "conta-travada@luxclin.app.br");

  const lockedAlert = page
    .getByRole("alert")
    .filter({ hasText: "A conta foi travada por tentativas de acesso em série." });

  await expect(lockedAlert).toContainText(
    "Verifique seu e-mail para definir uma nova senha.",
  );
  await expect.soft(credentialAlert).toHaveCount(0);
  await expect.soft(lockedAlert.getByRole("link")).toHaveCount(0);
});

const CLIENT_IP_CHAINS = [
  { chain: "203.0.113.7", forwardedFor: "203.0.113.7" },
  { chain: "198.51.100.9, 203.0.113.7", forwardedFor: "203.0.113.7" },
  { chain: "203.0.113.7:41234", forwardedFor: "203.0.113.7" },
  { chain: "[2001:db8::1]:443", forwardedFor: "2001:db8::1" },
  { chain: "nao-e-um-ip", forwardedFor: null },
] as const;

async function lastLoginCall(page: Page, email: string) {
  const response = await page.request.get(`${STUB_URL}/__e2e/login-calls`);
  const { logins } = (await response.json()) as {
    logins: { email: string; forwardedFor: string | null }[];
  };

  return logins.filter((login) => login.email === email).at(-1);
}

test("o backend recebe apenas o hop mais próximo da cadeia de proxies", async ({
  page,
}) => {
  const run = randomUUID();
  let chain: string = CLIENT_IP_CHAINS[0].chain;

  await page.route("**/login", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    return route.continue({
      headers: { ...route.request().headers(), "x-forwarded-for": chain },
    });
  });

  await page.goto("/login");

  for (const [index, hop] of CLIENT_IP_CHAINS.entries()) {
    chain = hop.chain;

    const email = `ip-do-cliente-${index}-${run}@luxclin.app.br`;

    await submitLogin(page, email);

    await expect
      .poll(() => lastLoginCall(page, email))
      .toEqual({ email, forwardedFor: hop.forwardedFor });
  }
});
