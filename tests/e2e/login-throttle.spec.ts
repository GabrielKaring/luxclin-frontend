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

  await submitLogin(page, `espera-${WAIT_SECONDS}@luxclin.dev`);

  const alerta = page
    .getByRole("alert")
    .filter({ hasText: "Muitas tentativas seguidas." });
  const entrar = page.getByRole("button", { name: "Entrar" });

  await expect(alerta).toBeVisible();
  await expect(alerta).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS} segundos.`,
  );
  await expect(entrar).toBeDisabled();

  await page.clock.runFor(15_000);
  await expect(alerta).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS - 15} segundos.`,
  );
  await expect.soft(entrar).toBeDisabled();

  await page.clock.runFor(30_000);
  await expect(alerta).toContainText("Você já pode tentar novamente.");
  await expect(alerta).not.toContainText("Você poderá tentar novamente em");
  await expect(entrar).toBeEnabled();
});

test("espera longa do 429 é anunciada em minutos", async ({ page }) => {
  await page.goto("/login");

  await submitLogin(page, "espera-900@luxclin.dev");

  const alerta = page
    .getByRole("alert")
    .filter({ hasText: "Muitas tentativas seguidas." });

  await expect(alerta).toContainText("Você poderá tentar novamente em 15 minutos.");
  await expect(alerta).not.toContainText("segundos");
  await expect(page.getByRole("button", { name: "Entrar" })).toBeDisabled();
});

test("recusa por credencial deixa tentar de novo; conta travada só informa", async ({
  page,
}) => {
  await page.goto("/login");

  await submitLogin(page, "admin@luxclin.dev", "senhaerrada");

  const entrar = page.getByRole("button", { name: "Entrar" });
  const credencial = page
    .getByRole("alert")
    .filter({ hasText: "E-mail ou senha incorretos." });

  await expect(credencial).toBeVisible();
  await expect.soft(entrar).toBeEnabled();

  await submitLogin(page, "conta-travada@luxclin.dev");

  const travada = page
    .getByRole("alert")
    .filter({ hasText: "A conta foi travada por tentativas de acesso em série." });

  await expect(travada).toContainText(
    "Verifique seu e-mail para definir uma nova senha.",
  );
  await expect.soft(credencial).toHaveCount(0);
  await expect.soft(travada.getByRole("link")).toHaveCount(0);
  await expect.soft(travada.getByRole("button")).toHaveCount(0);
});

test("a tentativa de login chega ao backend com o IP do cliente", async ({ page }) => {
  const email = "ip-do-cliente@luxclin.dev";
  const clientIp = "203.0.113.7";

  await page.route("**/login", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    return route.continue({
      headers: { ...route.request().headers(), "x-forwarded-for": clientIp },
    });
  });

  await page.goto("/login");
  await submitLogin(page, email);

  await expect(
    page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." }),
  ).toBeVisible();

  const response = await page.request.get(`${STUB_URL}/__e2e/login-calls`);
  const { logins } = (await response.json()) as {
    logins: { email: string; forwardedFor: string | null }[];
  };

  expect(logins.filter((login) => login.email === email).at(-1)).toEqual({
    email,
    forwardedFor: clientIp,
  });
});
