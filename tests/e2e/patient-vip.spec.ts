import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const VALID_CPF = "529.982.247-25";
const CLIENT_PATH = `/api/proxy/api/v1/clients/${IDS.client}`;
const LIST_PATH = "/api/proxy/api/v1/clients";

type ClientBody = Record<string, unknown>;

const EDITABLE = { cpf: VALID_CPF, birth_date: "1990-01-01", age: 36, gender: "female" };

const headerBadge = (page: Page, name: string): Locator =>
  page.getByRole("heading", { level: 1, name }).locator("..").getByText("VIP", { exact: true });

const rowBadge = (page: Page, name: RegExp): Locator =>
  page.getByRole("row", { name }).getByText("VIP", { exact: true });

const vipControl = (page: Page): Locator =>
  page.getByRole("dialog").getByRole("checkbox", { name: "Paciente VIP" });

function captureBodies(page: Page, method: string, path: string): ClientBody[] {
  const bodies: ClientBody[] = [];
  page.on("request", (request) => {
    if (request.method() === method && new URL(request.url()).pathname === path) {
      bodies.push(request.postDataJSON() as ClientBody);
    }
  });
  return bodies;
}

async function persistVip(page: Page, initial: boolean): Promise<void> {
  const state = { isVip: initial };

  await page.route(
    (url) => url.pathname === CLIENT_PATH,
    async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        state.isVip = (request.postDataJSON() as ClientBody).is_vip === true;
        return route.fallback();
      }
      if (request.method() !== "GET") return route.fallback();
      const response = await route.fetch();
      const json = await response.json();
      await route.fulfill({
        response,
        json: { ...json, data: { ...json.data, ...EDITABLE, is_vip: state.isVip } },
      });
    },
  );

  await page.route(
    (url) => url.pathname === LIST_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const response = await route.fetch();
      const json = await response.json();
      const data = json.data.map((client: ClientBody) =>
        client.id === IDS.client ? { ...client, is_vip: state.isVip } : client,
      );
      await route.fulfill({ response, json: { ...json, data } });
    },
  );
}

async function fillNewPatient(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Novo paciente" }).first().click();
  await page.getByLabel("Nome completo *").fill("Paciente Novo E2E");
  await page.getByLabel("CPF *").fill(VALID_CPF);
  await page.getByLabel("Data de nascimento *").fill("1990-01-01");
  await page.getByLabel("Telefone *").fill("(48) 99999-9999");
  await page.getByLabel("Gênero *").click();
  await page.getByRole("option", { name: "Feminino" }).click();
}

test("o selo VIP acompanha o nome do paciente VIP na listagem, no perfil e no prontuário, e não aparece para quem não é VIP", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  await page.goto("/patients");
  await expect(rowBadge(page, /Paciente E2E/)).toBeVisible();
  await expect(page.getByRole("row", { name: /Paciente Inativo E2E/ })).toBeVisible();
  await expect(rowBadge(page, /Paciente Inativo E2E/)).toHaveCount(0);

  await page.goto(`/patients/${IDS.client}`);
  await expect(headerBadge(page, "Paciente E2E")).toBeVisible();

  await page.goto(`/patients/${IDS.client}/records`);
  await expect(headerBadge(page, "Paciente E2E")).toBeVisible();

  await page.goto(`/patients/${IDS.clientInactive}`);
  await expect(page.getByRole("heading", { level: 1, name: "Paciente Inativo E2E" })).toBeVisible();
  await expect(headerBadge(page, "Paciente Inativo E2E")).toHaveCount(0);
});

for (const marked of [false, true]) {
  test(`o cadastro começa com Paciente VIP desmarcado e envia is_vip ${marked} ${marked ? "quando marcado" : "sem tocar no controle"}`, async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const posts = captureBodies(page, "POST", LIST_PATH);
    await page.goto("/patients");

    await fillNewPatient(page);
    await expect(vipControl(page)).not.toBeChecked();
    if (marked) await vipControl(page).check();
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("Paciente cadastrado com sucesso.")).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(posts[0].is_vip).toBe(marked);
  });
}

test("a edição parte do VIP atual: salvar outro campo mantém o selo, e desmarcar tira o selo do perfil, da listagem e do prontuário sem recarregar", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await persistVip(page, true);
  const puts = captureBodies(page, "PUT", CLIENT_PATH);
  await page.goto(`/patients/${IDS.client}`);

  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(vipControl(page)).toBeChecked();
  await page.getByLabel("Telefone *").fill("(48) 98888-8888");
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  expect(puts).toHaveLength(1);
  expect(puts[0].is_vip).toBe(true);
  await expect(headerBadge(page, "Paciente E2E")).toBeVisible();

  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await vipControl(page).uncheck();
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  expect(puts).toHaveLength(2);
  expect(puts[1].is_vip).toBe(false);
  await expect(headerBadge(page, "Paciente E2E")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();

  await page.getByRole("link", { name: "Voltar para pacientes" }).click();
  await expect(page.getByRole("row", { name: /Paciente E2E/ })).toBeVisible();
  await expect(rowBadge(page, /Paciente E2E/)).toHaveCount(0);

  await page.getByRole("link", { name: "Paciente E2E", exact: true }).click();
  await page.getByRole("link", { name: "Abrir prontuário" }).click();
  await expect(page).toHaveURL(new RegExp(`/patients/${IDS.client}/records$`));
  await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
  await expect(headerBadge(page, "Paciente E2E")).toHaveCount(0);
});
