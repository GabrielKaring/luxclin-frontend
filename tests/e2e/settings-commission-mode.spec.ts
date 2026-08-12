import { expect, test, type Locator, type Page, type Request } from "@playwright/test";
import { clearAuth, seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";

// A clínica escolhe se o atendimento concluído gera comissão, e a escolha vale
// para o que vier depois: o que já foi registrado não é tocado. Como o mesmo
// endpoint carrega a grade de funcionamento, salvar só a chave não pode mexer
// nos horários nem colocar agendamento nenhum em revisão — o payload vai
// completo, com a grade idêntica à que o servidor entregou.

const SETTINGS_URL = "/settings";
const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";

const SECTION_TITLE = "Modelo de remuneração";
const WITH_COMMISSION = "Trabalha com comissão";
const WITHOUT_COMMISSION = "Não trabalha com comissão";
const TURN_OFF = "Desativar comissão";
const TURN_ON = "Ativar comissão";
const REVIEW_BANNER = "Agendamentos precisam de revisão";

const isSettings = (url: URL): boolean => url.pathname === SETTINGS_PATH;

const dialog = (page: Page): Locator => page.getByRole("dialog");

const modeButton = (page: Page, label: string): Locator =>
  page.getByRole("button", { name: label, exact: true }).and(page.locator("main button"));

/** Escritas disparadas pelo browser em qualquer rota do BFF, na ordem. */
function trackWrites(page: Page): { method: string; path: string }[] {
  const writes: { method: string; path: string }[] = [];
  page.on("request", (request) => {
    const method = request.method();
    const { pathname } = new URL(request.url());
    if (method === "GET" || !pathname.startsWith("/api/proxy/")) return;
    writes.push({ method, path: pathname });
  });
  return writes;
}

/** Corpo do GET que serviu a configuração à tela. */
async function servedSettings(page: Page): Promise<Record<string, unknown>> {
  const response = await page.waitForResponse(
    (res) => isSettings(new URL(res.url())) && res.request().method() === "GET",
  );
  const { data } = (await response.json()) as { data: Record<string, unknown> };
  return data;
}

function payloadOf(request: Request): Record<string, unknown> {
  return (request.postDataJSON() ?? {}) as Record<string, unknown>;
}

test("o gestor desliga a comissão pela confirmação, e desistir no meio não escreve nada", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const writes = trackWrites(page);

  const served = servedSettings(page);
  await page.goto(SETTINGS_URL);
  const settings = await served;

  await expect(page.getByRole("heading", { name: SECTION_TITLE })).toBeVisible();
  await expect(page.getByText(WITH_COMMISSION, { exact: true })).toBeVisible();
  await expect.soft(modeButton(page, TURN_OFF)).toBeVisible();

  await modeButton(page, TURN_OFF).click();

  await expect(dialog(page).getByRole("heading", { name: TURN_OFF, exact: true })).toBeVisible();
  await expect
    .soft(
      dialog(page).getByText("Os atendimentos concluídos a partir de agora deixam de gerar comissão."),
    )
    .toBeVisible();
  // O que já foi registrado não é apagado, e o diálogo precisa dizer isso.
  await expect
    .soft(
      dialog(page).getByText(
        "As comissões já registradas permanecem, e o extrato dos períodos anteriores continua disponível.",
      ),
    )
    .toBeVisible();

  await dialog(page).getByRole("button", { name: "Voltar" }).click();

  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByText(WITH_COMMISSION, { exact: true })).toBeVisible();
  expect.soft(writes, "escritas após desistir").toEqual([]);

  await modeButton(page, TURN_OFF).click();
  const saved = page.waitForRequest(
    (request) => request.method() === "PUT" && isSettings(new URL(request.url())),
  );
  await dialog(page).getByRole("button", { name: TURN_OFF, exact: true }).click();

  await expect(
    page.getByText("A clínica deixa de gerar comissão nos próximos atendimentos concluídos."),
  ).toBeVisible();

  // A grade e o fuso viajam junto, iguais ao que o servidor entregou: um PUT
  // parcial reescreveria os horários de funcionamento da clínica.
  const payload = payloadOf(await saved);
  expect.soft(payload.uses_commission, "chave enviada").toBe(false);
  expect.soft(payload.timezone, "fuso enviado").toBe(settings.timezone);
  expect.soft(payload.business_hours, "grade enviada").toEqual(settings.business_hours);

  // Nenhuma outra escrita: mexer na chave não toca em comissão registrada.
  expect
    .soft(writes, "escritas do salvamento")
    .toEqual([{ method: "PUT", path: SETTINGS_PATH }]);

  // A tela reflete o novo modo e a grade continua onde estava.
  await expect(page.getByText(WITHOUT_COMMISSION, { exact: true })).toBeVisible();
  await expect.soft(modeButton(page, TURN_ON)).toBeVisible();
  await expect.soft(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
  await expect.soft(page.getByLabel("Abertura de Segunda")).toHaveValue("08:00");
  await expect.soft(page.getByText(REVIEW_BANNER)).toHaveCount(0);
});

test("com a comissão desligada, a seção mostra o estado e a ativação envia a grade intacta", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner", fault: "clinic-without-commission" });
  const writes = trackWrites(page);

  const served = servedSettings(page);
  await page.goto(SETTINGS_URL);
  const settings = await served;

  await expect(page.getByText(WITHOUT_COMMISSION, { exact: true })).toBeVisible();
  await expect.soft(modeButton(page, TURN_ON)).toBeVisible();
  await expect.soft(modeButton(page, TURN_OFF)).toHaveCount(0);

  await modeButton(page, TURN_ON).click();

  await expect(
    dialog(page).getByText(
      "Os atendimentos concluídos a partir de agora passam a gerar comissão para o profissional,",
      { exact: false },
    ),
  ).toBeVisible();

  const saved = page.waitForRequest(
    (request) => request.method() === "PUT" && isSettings(new URL(request.url())),
  );
  await dialog(page).getByRole("button", { name: TURN_ON, exact: true }).click();

  await expect(
    page.getByText("A clínica passa a gerar comissão nos próximos atendimentos concluídos."),
  ).toBeVisible();

  const payload = payloadOf(await saved);
  expect.soft(payload.uses_commission, "chave enviada").toBe(true);
  expect.soft(payload.timezone, "fuso enviado").toBe(settings.timezone);
  expect.soft(payload.business_hours, "grade enviada").toEqual(settings.business_hours);
  expect
    .soft(writes, "escritas do salvamento")
    .toEqual([{ method: "PUT", path: SETTINGS_PATH }]);

  await expect(page.getByText(WITH_COMMISSION, { exact: true })).toBeVisible();
  await expect.soft(page.getByText(REVIEW_BANNER)).toHaveCount(0);
});

test("falha ao salvar avisa e deixa o modo como estava", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });

  await page.route(
    (url) => isSettings(url),
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao salvar as configurações.")),
      });
    },
  );

  await page.goto(SETTINGS_URL);
  await expect(page.getByText(WITH_COMMISSION, { exact: true })).toBeVisible();

  await modeButton(page, TURN_OFF).click();
  await dialog(page).getByRole("button", { name: TURN_OFF, exact: true }).click();

  await expect(page.getByText("Não foi possível salvar o modelo de remuneração.")).toBeVisible();
  await expect
    .soft(page.getByText("A clínica deixa de gerar comissão nos próximos atendimentos concluídos."))
    .toHaveCount(0);

  await page.keyboard.press("Escape");

  // Nada de estado otimista: o que a tela mostra é o que o backend guardou.
  await expect(page.getByText(WITH_COMMISSION, { exact: true })).toBeVisible();
  await expect.soft(page.getByText(WITHOUT_COMMISSION, { exact: true })).toHaveCount(0);
  await expect.soft(modeButton(page, TURN_OFF)).toBeEnabled();
});

test("configuração ilegível avisa a falha em vez de oferecer uma troca às cegas", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const writes = trackWrites(page);

  await page.route(
    (url) => isSettings(url),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar as configurações.")),
      });
    },
  );

  await page.goto(SETTINGS_URL);

  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar o modelo de remuneração" }),
  ).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "A configuração da clínica não respondeu. Recarregue a página para tentar de novo.",
      ),
    )
    .toBeVisible();
  // Sem saber o estado atual, o botão diria a ação errada.
  await expect.soft(modeButton(page, TURN_OFF)).toHaveCount(0);
  await expect.soft(modeButton(page, TURN_ON)).toHaveCount(0);
  await expect.soft(page.getByText(WITH_COMMISSION, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(WITHOUT_COMMISSION, { exact: true })).toHaveCount(0);
  expect.soft(writes, "escritas na tela em falha").toEqual([]);
});

test("quem não é gestão não alcança o modelo de remuneração", async ({ page, context }) => {
  await seedAuth(context, { role: "professional" });
  const writes = trackWrites(page);

  await page.goto(SETTINGS_URL);

  await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toBeVisible();
  await expect.soft(page.getByText(SECTION_TITLE)).toHaveCount(0);
  await expect.soft(modeButton(page, TURN_OFF)).toHaveCount(0);
  await expect.soft(modeButton(page, TURN_ON)).toHaveCount(0);

  await clearAuth(context);
  await seedAuth(context, { role: "receptionist" });
  await page.goto(SETTINGS_URL);

  await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toBeVisible();
  await expect.soft(page.getByText(SECTION_TITLE)).toHaveCount(0);
  await expect.soft(modeButton(page, TURN_ON)).toHaveCount(0);
  expect.soft(writes, "escritas de quem não é gestão").toEqual([]);
});
