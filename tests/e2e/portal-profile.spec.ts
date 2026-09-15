import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { PORTAL_NOW, PORTAL_PROFILE, USERS } from "./stub/fixtures";

const NOW = new Date(PORTAL_NOW);

const PROFILE_URL = "/portal/profile";

const READ_ROUTE = "GET api/v1/portal/profile";
const SAVE_ROUTE = "PATCH api/v1/portal/profile";
const CHANGE_PASSWORD_ROUTE = "POST api/v1/auth/change-password";

const CURRENT_PASSWORD = "atualSenhA123#";
const NEW_PASSWORD = "novaSenhA456#";

const PATTERN_MESSAGE = "Telefone inválido (use (00) 00000-0000)";
const CONNECTION_MESSAGE =
  "Não foi possível salvar seus dados. Verifique a conexão e tente de novo.";
const FALLBACK_MESSAGE = "Não foi possível salvar seus dados. Tente novamente.";
const READ_ERROR_MESSAGE =
  "Não foi possível carregar o telefone que a clínica tem hoje. Sem ele, salvar agora apagaria o número atual — tente carregar de novo.";
const HINT_WITH_PHONE = "Deixe em branco para remover o número que a clínica tem hoje.";
const HINT_WITHOUT_PHONE = "Você ainda não cadastrou um telefone para a clínica falar com você.";

async function openPortal(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

function phoneField(page: Page) {
  return page.getByLabel("Telefone");
}

function saveButton(page: Page) {
  return page.getByRole("button", { name: /Salvar telefone|Salvando/ });
}

function fieldError(page: Page) {
  return page.locator("#phone-error");
}

function recordSaves(page: Page): Record<string, unknown>[] {
  const saves: Record<string, unknown>[] = [];

  page.on("request", (request) => {
    if (request.method() !== "PATCH") return;
    if (!request.url().includes("/api/proxy/api/v1/portal/profile")) return;

    saves.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
  });

  return saves;
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

function profileBody(phone: string | null) {
  return { data: { name: USERS.client.name, email: USERS.client.email, phone } };
}

function currentPasswordField(page: Page) {
  return page.getByLabel("Senha atual", { exact: true });
}

function newPasswordField(page: Page) {
  return page.getByLabel("Nova senha", { exact: true });
}

function confirmPasswordField(page: Page) {
  return page.getByLabel("Confirmar nova senha", { exact: true });
}

function changePasswordButton(page: Page) {
  return page.getByRole("button", { name: /Salvar nova senha|Salvando/ });
}

async function fillNewPassword(
  page: Page,
  values: { current: string; next: string; confirm?: string }
): Promise<void> {
  await currentPasswordField(page).fill(values.current);
  await newPasswordField(page).fill(values.next);
  await confirmPasswordField(page).fill(values.confirm ?? values.next);
}

function recordPasswordChanges(page: Page): Record<string, unknown>[] {
  const sent: Record<string, unknown>[] = [];

  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (!request.url().includes("/api/proxy/api/v1/auth/change-password")) return;

    sent.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
  });

  return sent;
}

// ---------------------------------------------------------------------------
// O telefone que a clínica tem hoje
// ---------------------------------------------------------------------------

test.describe("telefone do cliente", () => {
  test("a tela abre com o número atual e o telefone digitado ganha máscara antes de sair no PATCH", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);

    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [SAVE_ROUTE]: async (route) => {
        await held;
        await json(route, profileBody("(11) 98888-7777"));
      },
    });
    await page.goto(PROFILE_URL);

    await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeVisible();
    await expect.soft(page.getByRole("main").getByText(USERS.client.name)).toBeVisible();
    await expect.soft(page.getByRole("main").getByText(USERS.client.email)).toBeVisible();

    // Ver o número atual é o que permite decidir: manter, trocar ou apagar.
    await expect(phoneField(page)).toHaveValue(PORTAL_PROFILE.phone);
    await expect.soft(page.locator("#phone-hint")).toHaveText(HINT_WITH_PHONE);
    await expect.soft(phoneField(page)).toHaveAttribute("aria-describedby", "phone-hint");
    await expect.soft(phoneField(page)).toHaveAttribute("aria-invalid", "false");

    await phoneField(page).fill("11988887777");

    await expect(phoneField(page)).toHaveValue("(11) 98888-7777");

    await saveButton(page).click();

    await expect(page.getByRole("button", { name: "Salvando…" })).toBeDisabled();

    release();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(saveButton(page)).toBeEnabled();
    // O que o backend recebe é o número mascarado, nunca os dígitos crus.
    expect(saves).toEqual([{ phone: "(11) 98888-7777" }]);
  });

  test("apagar o campo remove o número, avisa da remoção e a tela passa a dizer que não há telefone", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [SAVE_ROUTE]: { body: profileBody(null) },
    });
    await page.goto(PROFILE_URL);

    await expect(phoneField(page)).toHaveValue(PORTAL_PROFILE.phone);

    await phoneField(page).fill("");
    await saveButton(page).click();

    await expect(page.getByText("Telefone removido.")).toBeVisible();
    // Remover é `null`, não string vazia: é o que o backend entende por apagar.
    expect(saves).toEqual([{ phone: null }]);
    await expect.soft(fieldError(page)).toHaveCount(0);
    await expect.soft(page.locator("#phone-hint")).toHaveText(HINT_WITHOUT_PHONE);
  });

  test("cliente sem telefone abre o campo vazio, e número incompleto para no formulário", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(null) },
      [SAVE_ROUTE]: { body: profileBody("(21) 97777-6666") },
    });
    await page.goto(PROFILE_URL);

    await expect(phoneField(page)).toHaveValue("");
    await expect.soft(page.locator("#phone-hint")).toHaveText(HINT_WITHOUT_PHONE);

    await phoneField(page).fill("11988");

    await expect(phoneField(page)).toHaveValue("(11) 988");

    await saveButton(page).click();

    await expect(fieldError(page)).toHaveText(PATTERN_MESSAGE);
    await expect.soft(phoneField(page)).toHaveAttribute("aria-invalid", "true");
    await expect
      .soft(phoneField(page))
      .toHaveAttribute("aria-describedby", "phone-hint phone-error");
    // Número pela metade não é contato: o schema barra antes de chegar ao servidor.
    expect.soft(saves).toEqual([]);

    await phoneField(page).fill("21977776666");
    await saveButton(page).click();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(fieldError(page)).toHaveCount(0);
    expect(saves).toEqual([{ phone: "(21) 97777-6666" }]);
  });
});

// ---------------------------------------------------------------------------
// Sem conhecer o número atual, não há formulário
// ---------------------------------------------------------------------------

test.describe("a leitura do telefone falha", () => {
  test("o formulário não aparece enquanto o número atual for desconhecido, e volta ao tentar de novo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);

    // A query reexecuta sozinha uma vez antes de desistir: só depois disso a
    // tela mostra o erro, então a leitura precisa falhar nas duas tentativas.
    let readFailures = 0;
    await mockProxy(page, {
      [READ_ROUTE]: async (route) => {
        if (readFailures < 2) {
          readFailures += 1;
          await json(route, apiError("SERVER_ERROR", "boom"), 500);
          return;
        }

        await json(route, profileBody(PORTAL_PROFILE.phone));
      },
      [SAVE_ROUTE]: { body: profileBody(null) },
    });
    await page.goto(PROFILE_URL);

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(READ_ERROR_MESSAGE);
    // Um formulário em branco aqui seria um botão para apagar o telefone sem
    // que o cliente jamais tenha visto o número.
    await expect(phoneField(page)).toHaveCount(0);
    await expect.soft(saveButton(page)).toHaveCount(0);
    expect.soft(saves).toEqual([]);

    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(phoneField(page)).toHaveValue(PORTAL_PROFILE.phone);
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Recusas do servidor ao salvar
// ---------------------------------------------------------------------------

test.describe("o servidor recusa o telefone", () => {
  test("a recusa de validação aparece no campo, não numa faixa solta na tela", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [SAVE_ROUTE]: {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          phone: ["O campo phone não pode ter mais de 20 caracteres."],
        }),
      },
    });
    await page.goto(PROFILE_URL);

    await phoneField(page).fill("11988887777");
    await saveButton(page).click();

    await expect(fieldError(page)).toHaveText("O campo phone não pode ter mais de 20 caracteres.");
    await expect.soft(phoneField(page)).toHaveAttribute("aria-invalid", "true");
    // Uma única mensagem: a do campo. Repetir numa faixa geral deixaria o
    // cliente procurando dois problemas onde só há um.
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(1);
    await expect.soft(page.getByText("Telefone atualizado.")).toHaveCount(0);
    await expect.soft(saveButton(page)).toBeEnabled();
  });

  test("erro sem detalhe de campo avisa em faixa geral e deixa o cliente tentar de novo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [SAVE_ROUTE]: { status: 500, body: apiError("SERVER_ERROR", "boom") },
    });
    await page.goto(PROFILE_URL);

    await phoneField(page).fill("11988887777");
    await saveButton(page).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(FALLBACK_MESSAGE);
    // Sem `details`, culpar o campo mandaria o cliente corrigir um número certo.
    await expect.soft(fieldError(page)).toHaveCount(0);
    await expect.soft(phoneField(page)).toHaveValue("(11) 98888-7777");
    await expect.soft(saveButton(page)).toBeEnabled();

    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [SAVE_ROUTE]: { body: profileBody("(11) 98888-7777") },
    });
    await saveButton(page).click();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("conexão caída avisa da conexão em vez de deixar o botão parado sem resposta", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    // A leitura passa, mas o PATCH fica sem handler: `mockProxy` aborta, que é
    // a queda de rede vista pelo cliente no momento de salvar.
    await mockProxy(page, { [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) } });
    await page.goto(PROFILE_URL);

    await phoneField(page).fill("11988887777");
    await saveButton(page).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(CONNECTION_MESSAGE);
    await expect.soft(fieldError(page)).toHaveCount(0);
    await expect.soft(saveButton(page)).toBeEnabled();
    await expect.soft(page.getByText("Telefone atualizado.")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Trocar a própria senha pelo portal
// ---------------------------------------------------------------------------

test.describe("troca de senha do cliente", () => {
  test("a troca manda as três senhas e termina no login, com a sessão apagada", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const sent = recordPasswordChanges(page);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      // O backend revoga o token da própria requisição que trocou a senha:
      // depois deste 200 nenhuma tela pode seguir usando a sessão antiga.
      [CHANGE_PASSWORD_ROUTE]: { body: { data: { message: "ok" } } },
    });
    await page.goto(PROFILE_URL);

    await expect(page.getByRole("heading", { name: "Trocar minha senha" })).toBeVisible();

    await fillNewPassword(page, { current: CURRENT_PASSWORD, next: NEW_PASSWORD });
    await changePasswordButton(page).click();

    await expect(page).toHaveURL(/\/login$/);
    // O sintoma proibido: a sessão morta virar erro na cara do cliente.
    await expect.soft(page).not.toHaveURL(/session-unavailable/);
    await expect.soft(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();

    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect.soft(names).not.toContain("access_token");
    expect.soft(names).not.toContain("refresh_token");

    expect(sent).toEqual([
      {
        current_password: CURRENT_PASSWORD,
        password: NEW_PASSWORD,
        password_confirmation: NEW_PASSWORD,
      },
    ]);
  });

  test("senha atual recusada pelo servidor aparece no campo dela e o formulário segue utilizável", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [CHANGE_PASSWORD_ROUTE]: {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          current_password: ["A senha atual está incorreta."],
        }),
      },
    });
    await page.goto(PROFILE_URL);

    await fillNewPassword(page, { current: "senhaErradA1#", next: NEW_PASSWORD });
    await changePasswordButton(page).click();

    await expect(page.locator("#current-password-error")).toHaveText(
      "A senha atual está incorreta."
    );
    await expect.soft(currentPasswordField(page)).toHaveAttribute("aria-invalid", "true");
    // Culpar a senha nova mandaria o cliente trocar o que estava certo.
    await expect.soft(page.locator("#new-password-error")).toHaveCount(0);
    await expect.soft(page).toHaveURL(/\/portal\/profile$/);
    await expect.soft(changePasswordButton(page)).toBeEnabled();

    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [CHANGE_PASSWORD_ROUTE]: { body: { data: { message: "ok" } } },
    });
    await currentPasswordField(page).fill(CURRENT_PASSWORD);
    await changePasswordButton(page).click();

    await expect(page).toHaveURL(/\/login$/);
  });

  test("repetir a senha atual como nova para no formulário, sem chegar ao servidor", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const sent = recordPasswordChanges(page);
    await mockProxy(page, {
      [READ_ROUTE]: { body: profileBody(PORTAL_PROFILE.phone) },
      [CHANGE_PASSWORD_ROUTE]: { body: { data: { message: "ok" } } },
    });
    await page.goto(PROFILE_URL);

    await fillNewPassword(page, { current: CURRENT_PASSWORD, next: CURRENT_PASSWORD });
    await changePasswordButton(page).click();

    await expect(page.locator("#new-password-error")).toHaveText(
      "A nova senha precisa ser diferente da atual."
    );
    await expect.soft(newPasswordField(page)).toHaveAttribute("aria-invalid", "true");
    // Trocar uma senha por ela mesma derrubaria todas as sessões à toa.
    expect.soft(sent).toEqual([]);
    await expect.soft(page).toHaveURL(/\/portal\/profile$/);

    await newPasswordField(page).fill(NEW_PASSWORD);
    await confirmPasswordField(page).fill(NEW_PASSWORD);
    await changePasswordButton(page).click();

    await expect(page).toHaveURL(/\/login$/);
  });
});

// ---------------------------------------------------------------------------
// Como se chega ao perfil, e o que ele não mostra
// ---------------------------------------------------------------------------

test.describe("acesso ao perfil pelo portal", () => {
  test("o nome no cabeçalho leva ao perfil, que não expõe financeiro nem prontuário", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.goto("/portal");

    const nameLink = page.getByRole("link", { name: USERS.client.name });
    await expect(nameLink).toHaveAttribute("href", "/portal/profile");

    await nameLink.click();

    await expect(page).toHaveURL(/\/portal\/profile$/);
    await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeVisible();
    // Sem mock: é o stub respondendo, como qualquer outra tela do portal.
    await expect(phoneField(page)).toHaveValue(PORTAL_PROFILE.phone);

    const main = page.getByRole("main");
    await expect.soft(main.getByRole("term")).toHaveText(["Nome", "E-mail"]);
    await expect
      .soft(main.getByRole("definition"))
      .toHaveText([USERS.client.name, USERS.client.email]);
    await expect.soft(main).not.toContainText("R$");
    await expect.soft(main).not.toContainText(/prontuário/i);
    await expect.soft(main).not.toContainText(/comissão/i);
    await expect.soft(main).not.toContainText(/pagamento/i);
    // Só o e-mail continua fora do alcance do cliente; mandá-lo procurar a
    // clínica para trocar a senha viraria mentira agora que a tela troca.
    await expect.soft(main).toContainText("Para trocar seu e-mail, fale com a clínica.");
    await expect.soft(main).not.toContainText(/sua senha, fale com a clínica/i);
    await expect.soft(page.getByLabel("E-mail")).toHaveCount(0);
    await expect.soft(newPasswordField(page)).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Navegação do portal" });
    await expect.soft(nav.getByRole("link", { name: "Início" })).toBeVisible();
    await expect.soft(nav.getByRole("link", { name: /financeiro/i })).toHaveCount(0);
    await expect.soft(nav.getByRole("link", { name: /prontuário/i })).toHaveCount(0);
  });

  test("quem não é cliente não chega ao perfil do portal", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(PROFILE_URL);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { name: "Meu perfil" })).toHaveCount(0);
  });
});
