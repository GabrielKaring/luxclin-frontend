import { expect, test, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS, STAFF } from "./stub/fixtures";

const USERS_PATH = "/api/proxy/api/v1/users";

const RECEPTIONIST = STAFF.find((user) => user.id === IDS.userReceptionist)!;
const ADMIN = STAFF.find((user) => user.id === IDS.userAdmin)!;
const OWNER = STAFF.find((user) => user.id === IDS.userOwner)!;
const PATIENT = {
  ...RECEPTIONIST,
  id: IDS.userClient,
  name: "Paciente Conta E2E",
  email: "paciente.conta@luxclin.app.br",
  roles: ["client"],
  pending_activation: false,
};

const SELF_REASON = "Você não pode desativar a si mesmo.";
const NON_STAFF_REASON = "Papel fora da equipe: não pode ser alterado por aqui.";
const OWNER_REASON = "Só o proprietário pode alterar outro proprietário.";

type StaffUser = {
  id: string;
  name: string;
  email: string;
  roles: readonly string[];
  is_active: boolean;
  pending_activation: boolean;
};

function listBody(users: readonly StaffUser[]) {
  return {
    data: users,
    meta: { current_page: 1, last_page: 1, per_page: 15, total: users.length },
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function trackUserUpdates(page: Page): Record<string, unknown>[] {
  const payloads: Record<string, unknown>[] = [];

  page.on("request", (req) => {
    if (req.method() !== "PUT") return;
    if (!new URL(req.url()).pathname.startsWith(`${USERS_PATH}/`)) return;
    payloads.push(req.postDataJSON() as Record<string, unknown>);
  });

  return payloads;
}

const userSwitch = (page: Page, name: string) =>
  page.getByRole("switch", { name: `Usuário ativo: ${name}`, exact: true });

test("a chave desativa e reativa o usuário da equipe reenviando nome e papel no corpo", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  let isActive = true;
  const payloads = trackUserUpdates(page);

  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([{ ...RECEPTIONIST, is_active: isActive }]));
    },
  );
  await page.route(
    (url) => url.pathname === `${USERS_PATH}/${IDS.userReceptionist}`,
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      const body = route.request().postDataJSON() as { is_active: boolean };
      isActive = body.is_active;
      await fulfillJson(route, { data: { ...RECEPTIONIST, is_active: isActive } });
    },
  );

  await page.goto("/settings?section=team");

  const chave = userSwitch(page, RECEPTIONIST.name);
  await expect(chave).toHaveAttribute("aria-checked", "true");
  await expect.soft(page.getByRole("columnheader", { name: "Ativo" })).toBeVisible();

  await chave.click();

  await expect(page.getByText(`${RECEPTIONIST.name} foi desativado.`)).toBeVisible();
  await expect.soft(chave).toHaveAttribute("aria-checked", "false");

  await chave.click();

  await expect(page.getByText(`${RECEPTIONIST.name} foi reativado.`)).toBeVisible();
  await expect.soft(chave).toHaveAttribute("aria-checked", "true");

  expect(payloads).toEqual([
    { name: RECEPTIONIST.name, role: "receptionist", is_active: false },
    { name: RECEPTIONIST.name, role: "receptionist", is_active: true },
  ]);
});

const editButton = (page: Page, name: string) =>
  page.getByRole("button", { name: `Editar ${name}`, exact: true });

test("a chave fica travada com o motivo à vista no próprio ator, em papel fora da equipe e em outro proprietário", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([ADMIN, PATIENT, OWNER, RECEPTIONIST]));
    },
  );

  await page.goto("/settings?section=team");

  await expect(userSwitch(page, RECEPTIONIST.name)).toBeEnabled();

  await expect.soft(userSwitch(page, ADMIN.name)).toBeDisabled();
  await expect.soft(page.getByText(SELF_REASON)).toBeVisible();
  await expect.soft(userSwitch(page, PATIENT.name)).toBeDisabled();
  await expect.soft(page.getByText(NON_STAFF_REASON)).toBeVisible();
  await expect.soft(userSwitch(page, OWNER.name)).toBeDisabled();
  await expect.soft(page.getByText(OWNER_REASON)).toBeVisible();

  await expect.soft(editButton(page, PATIENT.name)).toBeDisabled();
  await expect.soft(editButton(page, RECEPTIONIST.name)).toBeEnabled();
  await expect.soft(editButton(page, ADMIN.name)).toBeEnabled();
  await expect.soft(editButton(page, OWNER.name)).toBeEnabled();
});

test("enquanto o perfil do ator não chega a coluna inteira fica travada e sem motivo na tela", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/me",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await held;
      await route.fallback();
    },
  );
  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([ADMIN, PATIENT, RECEPTIONIST]));
    },
  );

  await page.goto("/settings?section=team");

  await expect(userSwitch(page, RECEPTIONIST.name)).toBeDisabled();
  await expect.soft(userSwitch(page, ADMIN.name)).toBeDisabled();
  await expect.soft(userSwitch(page, PATIENT.name)).toBeDisabled();
  await expect.soft(page.getByText(SELF_REASON)).toHaveCount(0);
  await expect.soft(page.getByText(NON_STAFF_REASON)).toHaveCount(0);

  release();

  await expect(userSwitch(page, RECEPTIONIST.name)).toBeEnabled();
  await expect.soft(page.getByText(SELF_REASON)).toBeVisible();
});

test("só com ver usuários a Equipe aparece sem convidar, sem editar, sem a coluna Ações e com as chaves travadas", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", permissions: ["users.view"] });
  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([ADMIN, RECEPTIONIST]));
    },
  );
  const actorLoaded = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/proxy/api/v1/me",
  );

  await page.goto("/settings");

  const nav = page.getByRole("navigation", { name: "Seções das configurações" });
  await expect(nav.getByRole("button")).toHaveText(["Equipe", "Segurança"]);
  await expect(page.getByRole("table", { name: "Usuários da clínica" }).getByRole("columnheader")).toHaveText([
    "Nome",
    "E-mail",
    "Papel",
    "Ativo",
  ]);
  await expect(page.getByRole("cell", { name: RECEPTIONIST.email, exact: true })).toBeVisible();
  await actorLoaded;

  await expect(userSwitch(page, RECEPTIONIST.name)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Convidar usuário" })).toHaveCount(0);
  await expect(editButton(page, RECEPTIONIST.name)).toHaveCount(0);
  await expect.soft(page.getByText(SELF_REASON)).toHaveCount(0);
});

test("falha ao gravar mostra a mensagem da API e deixa a chave no estado anterior", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([RECEPTIONIST]));
    },
  );
  await page.route(
    (url) => url.pathname === `${USERS_PATH}/${IDS.userReceptionist}`,
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      await fulfillJson(
        route,
        apiError("FORBIDDEN", "Você não tem permissão para alterar este usuário."),
        403,
      );
    },
  );

  await page.goto("/settings?section=team");

  const chave = userSwitch(page, RECEPTIONIST.name);
  await expect(chave).toHaveAttribute("aria-checked", "true");

  await chave.click();

  await expect(
    page.getByText("Você não tem permissão para alterar este usuário."),
  ).toBeVisible();
  await expect.soft(chave).toHaveAttribute("aria-checked", "true");
  await expect.soft(chave).toBeEnabled();
  await expect.soft(page.getByText(`${RECEPTIONIST.name} foi desativado.`)).toHaveCount(0);
});

test("o lápis abre a edição com os dados do usuário e grava o papel escolhido no select", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const payloads = trackUserUpdates(page);

  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([RECEPTIONIST]));
    },
  );

  await page.goto("/settings?section=team");
  await editButton(page, RECEPTIONIST.name).click();

  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Editar usuário")).toBeVisible();
  await expect.soft(drawer.getByLabel("Nome")).toHaveValue(RECEPTIONIST.name);
  await expect.soft(drawer.getByLabel("E-mail")).toHaveValue(RECEPTIONIST.email);
  await expect.soft(drawer.getByLabel("E-mail")).toBeDisabled();
  await expect.soft(drawer.getByLabel("Papel")).toHaveText("Recepcionista");

  await drawer.getByLabel("Papel").click();
  await page.getByRole("option", { name: "Profissional" }).click();
  await drawer.getByLabel("Nome").fill("Recepção Promovida");

  const ativo = drawer.getByRole("checkbox", { name: "Usuário ativo" });
  await expect.soft(ativo).toBeChecked();
  await ativo.click();
  await expect.soft(ativo).not.toBeChecked();

  await drawer.getByRole("button", { name: "Salvar" }).click();

  await expect(page.getByText("Usuário atualizado com sucesso.")).toBeVisible();
  await expect.soft(page.getByRole("dialog")).toHaveCount(0);
  expect(payloads).toEqual([
    { name: "Recepção Promovida", role: "professional", is_active: false },
  ]);
});

test("o drawer trava o papel do proprietário para o ator que não é dono e esconde a opção no select", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  await page.route(
    (url) => url.pathname === USERS_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await fulfillJson(route, listBody([OWNER, RECEPTIONIST]));
    },
  );

  await page.goto("/settings?section=team");
  await editButton(page, OWNER.name).click();

  const drawer = page.getByRole("dialog");
  await expect(drawer.getByLabel("Papel")).toHaveValue("Proprietário");
  await expect.soft(drawer.getByLabel("Papel")).toBeDisabled();

  await drawer.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await editButton(page, RECEPTIONIST.name).click();
  await page.getByRole("dialog").getByLabel("Papel").click();

  await expect(page.getByRole("option")).toHaveText([
    "Administrador",
    "Profissional",
    "Recepcionista",
  ]);
});

for (const { who, permissions } of [
  { who: "em leitura", permissions: ["users.view"] },
  { who: "com gestão", permissions: undefined },
]) {
  test(`${who}, cada cabeçalho da tabela da equipe alinha como as células da sua coluna`, async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", permissions });
    await page.goto("/settings?section=team");

    const table = page.getByRole("table", { name: "Usuários da clínica" });
    await expect(table.getByRole("cell", { name: RECEPTIONIST.email, exact: true })).toBeVisible();

    const sideOf = (cells: Element[]) =>
      cells.map((cell) => getComputedStyle(cell).textAlign.replace("start", "left").replace("end", "right"));
    const headers = await table.locator("thead th").evaluateAll(sideOf);
    const firstRow = await table.locator("tbody tr").first().locator("td").evaluateAll(sideOf);

    expect(firstRow).toHaveLength(headers.length);
    expect(headers).toEqual(firstRow);
  });
}
