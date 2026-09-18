import { expect, test, type Page } from "@playwright/test";
import { seedAuth, seedOnboardingAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";

/**
 * O backend recusa rota de negócio enquanto o cadastro da clínica não termina,
 * com 403 + `code: ONBOARDING_INCOMPLETE`. Quem descobre isso já dentro do app
 * precisa ser devolvido ao cadastro — e o 403 comum, que continua sendo falta
 * de permissão, não pode ser arrastado junto por essa mesma porta.
 */

const AGENDA_PATH = "/api/proxy/api/v1/appointments";
const ONBOARDING_INCOMPLETE = {
  error: true,
  code: "ONBOARDING_INCOMPLETE",
  message: "Conclua o cadastro da clínica para usar o sistema.",
  onboarding_step: "clinic_setup",
};

/** A listagem do dia; a consulta do banner de revisão usa a mesma rota com `to`. */
const GRID_WINDOW_DAYS = 7;

const isDayAgenda = (url: URL) => {
  if (url.pathname !== AGENDA_PATH) return false;

  const date = url.searchParams.get("date");
  const to = url.searchParams.get("to");

  if (!date) return false;
  if (!to) return true;

  const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;

  return span <= GRID_WINDOW_DAYS;
};

const accessDenied = (page: Page) =>
  page.getByRole("heading", { name: "Sem permissão de acesso" });

const nextPeriod = (page: Page) => page.getByRole("button", { name: "Próxima semana" });

/**
 * Registra o carregamento de documento da aba — é o que o redirect do cliente
 * provoca. Só isso: o App Router reescreve a URL sem recarregar, então observar
 * navegação de frame confundiria troca de rota client-side com recarga.
 */
function trackDocumentLoads(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document" && request.frame() === page.mainFrame()) {
      seen.push(new URL(request.url()).pathname);
    }
  });
  return seen;
}

/**
 * A agenda do dia aberto responde 200; a de qualquer outro dia, a recusa
 * pedida. Assim o teste abre a tela normalmente e só a virada de dia — um
 * gesto do usuário, não um refetch de fundo — encontra a recusa.
 */
async function refuseOtherDays(
  page: Page,
  refusal: { status: number; body: unknown; contentType?: string },
): Promise<void> {
  let openDate: string | null = null;

  await page.route(isDayAgenda, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();

    const date = new URL(route.request().url()).searchParams.get("date");
    openDate ??= date;

    if (date === openDate) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    }

    await route.fulfill({
      status: refusal.status,
      contentType: refusal.contentType ?? "application/json",
      body:
        typeof refusal.body === "string" ? refusal.body : JSON.stringify(refusal.body),
    });
  });
}

test("cadastro pendente descoberto dentro do app devolve o dono ao onboarding", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const documentLoads = trackDocumentLoads(page);
  await refuseOtherDays(page, {
    status: 403,
    body: ONBOARDING_INCOMPLETE,
  });

  await page.goto("/appointments");
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();

  // A sessão passa a ser a de uma clínica com o cadastro pela metade: é o que
  // o backend enxerga quando devolve a recusa da linha seguinte.
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "guarda-agenda" });
  await nextPeriod(page).click();

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: "Sua clínica" })).toBeVisible();
  // Cadastro pela metade não é falta de permissão: dizer "sem acesso" mandaria
  // o dono procurar um administrador que não tem o que resolver.
  await expect.soft(accessDenied(page)).toHaveCount(0);
  await expect
    .soft(
      page.getByText("Seu perfil não tem acesso à agenda da clínica.", { exact: false }),
    )
    .toHaveCount(0);
  expect
    .soft(documentLoads.filter((path) => path === "/onboarding").length)
    .toBeGreaterThan(0);
});

test("403 de permissão sem código mantém o aviso de acesso negado, sem desviar", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const documentLoads = trackDocumentLoads(page);
  await refuseOtherDays(page, {
    status: 403,
    // O `abort(403)` do Laravel devolve só a mensagem, sem `code`.
    body: { message: "This action is unauthorized." },
  });

  await page.goto("/appointments");
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();

  await nextPeriod(page).click();

  await expect(accessDenied(page)).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele.",
      ),
    )
    .toBeVisible();
  await expect.soft(page).toHaveURL(/\/appointments$/);
  expect.soft(documentLoads.filter((path) => path === "/onboarding")).toHaveLength(0);
});

test("403 de permissão com outro código não desvia para o cadastro", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const documentLoads = trackDocumentLoads(page);
  await refuseOtherDays(page, {
    status: 403,
    body: apiError("FORBIDDEN", "Acesso negado."),
  });

  await page.goto("/appointments");
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();

  await nextPeriod(page).click();

  await expect(accessDenied(page)).toBeVisible();
  await expect.soft(page).toHaveURL(/\/appointments$/);
  expect.soft(documentLoads.filter((path) => path === "/onboarding")).toHaveLength(0);
});

test("agenda negada pelo papel no backend continua terminando em acesso negado", async ({
  page,
  context,
}) => {
  // Sem override de rota: o 403 é o do próprio stub, pelo papel da sessão.
  await seedAuth(context, { role: "professional" });
  const documentLoads = trackDocumentLoads(page);

  await page.goto("/appointments");

  await expect(accessDenied(page)).toBeVisible();
  await expect.soft(page).toHaveURL(/\/appointments$/);
  expect.soft(documentLoads.filter((path) => path === "/onboarding")).toHaveLength(0);
});

test("403 com corpo ilegível não desvia nem quebra a tela", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  const documentLoads = trackDocumentLoads(page);
  await refuseOtherDays(page, {
    status: 403,
    contentType: "text/html",
    body: "<html><body>403 Forbidden</body></html>",
  });

  await page.goto("/appointments");
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();

  await nextPeriod(page).click();

  await expect(accessDenied(page)).toBeVisible();
  await expect.soft(page).toHaveURL(/\/appointments$/);
  expect.soft(documentLoads.filter((path) => path === "/onboarding")).toHaveLength(0);
});

test("a mesma recusa dentro do cadastro é mostrada em vez de recarregar a tela em ciclo", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "setting_password", tag: "guarda-sem-ciclo" });

  await page.goto("/onboarding");
  await expect(page.getByRole("heading", { name: "Defina sua senha" })).toBeVisible();

  const documentLoads = trackDocumentLoads(page);
  // Marca que só sobrevive se a página não for recarregada.
  await page.evaluate(() => {
    (window as unknown as { __alive?: boolean }).__alive = true;
  });

  await page.route("**/api/proxy/api/v1/onboarding/password", (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify(ONBOARDING_INCOMPLETE),
    }),
  );

  await page.getByLabel("Senha", { exact: true }).fill("batatinhA123#");
  await page.getByLabel("Confirmar senha").fill("batatinhA123#");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(
    page.getByText("Conclua o cadastro da clínica para usar o sistema."),
  ).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Defina sua senha" })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  expect
    .soft(
      await page.evaluate(
        () => (window as unknown as { __alive?: boolean }).__alive === true,
      ),
      "a tela seguiu a mesma, sem recarregar",
    )
    .toBe(true);
  expect.soft(documentLoads, "nenhuma recarga de documento").toHaveLength(0);
});
