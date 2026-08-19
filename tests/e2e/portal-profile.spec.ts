import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { PORTAL_NOW, USERS } from "./stub/fixtures";

const NOW = new Date(PORTAL_NOW);

const PROFILE_URL = "/portal/profile";

const PROFILE_ROUTE = "PATCH api/v1/portal/profile";

const REQUIRED_MESSAGE = "Telefone é obrigatório";
const PATTERN_MESSAGE = "Telefone inválido (use (00) 00000-0000)";
const CONNECTION_MESSAGE =
  "Não foi possível salvar seus dados. Verifique a conexão e tente de novo.";
const FALLBACK_MESSAGE = "Não foi possível salvar seus dados. Tente novamente.";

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

function savedProfile(phone: string | null) {
  return { data: { name: USERS.client.name, email: USERS.client.email, phone } };
}

// ---------------------------------------------------------------------------
// Salvar o telefone
// ---------------------------------------------------------------------------

test.describe("telefone do cliente", () => {
  test("o número digitado ganha máscara, é o que sai no PATCH e o cliente é avisado do sucesso", async ({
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
      [PROFILE_ROUTE]: async (route) => {
        await held;
        await json(route, savedProfile("(11) 98888-7777"));
      },
    });
    await page.goto(PROFILE_URL);

    await expect(page.getByRole("heading", { name: "Meu perfil" })).toBeVisible();
    await expect.soft(page.getByRole("main").getByText(USERS.client.name)).toBeVisible();
    await expect.soft(page.getByRole("main").getByText(USERS.client.email)).toBeVisible();

    await phoneField(page).fill("11988887777");

    await expect(phoneField(page)).toHaveValue("(11) 98888-7777");

    await saveButton(page).click();

    await expect(page.getByRole("button", { name: "Salvando…" })).toBeDisabled();

    release();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(saveButton(page)).toBeEnabled();
    // O que o backend recebe é o número mascarado, nunca os dígitos crus nem vazio.
    expect(saves).toEqual([{ phone: "(11) 98888-7777" }]);
  });

  test("telefone fixo de oito dígitos também é aceito e sai com a máscara curta", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);
    await mockProxy(page, { [PROFILE_ROUTE]: { body: savedProfile("(11) 3888-7777") } });
    await page.goto(PROFILE_URL);

    await phoneField(page).fill("1138887777");

    await expect(phoneField(page)).toHaveValue("(11) 3888-7777");

    await saveButton(page).click();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(fieldError(page)).toHaveCount(0);
    expect(saves).toEqual([{ phone: "(11) 3888-7777" }]);
  });

  test("campo vazio e número incompleto param no formulário e não chegam ao servidor", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const saves = recordSaves(page);
    await mockProxy(page, { [PROFILE_ROUTE]: { body: savedProfile("(21) 97777-6666") } });
    await page.goto(PROFILE_URL);

    await saveButton(page).click();

    await expect(fieldError(page)).toHaveText(REQUIRED_MESSAGE);
    await expect.soft(phoneField(page)).toHaveAttribute("aria-invalid", "true");
    // Apagar o telefone que a clínica tem hoje seria perder o único contato:
    // o schema é quem barra, então nada pode ter saído.
    expect.soft(saves).toEqual([]);

    await phoneField(page).fill("11988");

    await expect(phoneField(page)).toHaveValue("(11) 988");

    await saveButton(page).click();

    await expect(fieldError(page)).toHaveText(PATTERN_MESSAGE);
    expect.soft(saves).toEqual([]);

    await phoneField(page).fill("21977776666");
    await saveButton(page).click();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(fieldError(page)).toHaveCount(0);
    expect(saves).toEqual([{ phone: "(21) 97777-6666" }]);
  });

  test("o campo aponta para a explicação de sempre e passa a apontar também para o erro", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, { [PROFILE_ROUTE]: { body: savedProfile("(11) 98888-7777") } });
    await page.goto(PROFILE_URL);

    await expect(phoneField(page)).toHaveAttribute("aria-describedby", "phone-hint");
    await expect.soft(page.locator("#phone-hint")).toContainText(
      "Ainda não conseguimos mostrar aqui o número que a clínica tem hoje."
    );
    // A tela abre sem o número atual: prometer um valor que não existe seria
    // pior do que dizer que ele não está disponível.
    await expect.soft(phoneField(page)).toHaveValue("");
    await expect.soft(phoneField(page)).toHaveAttribute("aria-invalid", "false");

    await saveButton(page).click();

    await expect(phoneField(page)).toHaveAttribute("aria-describedby", "phone-hint phone-error");
    await expect.soft(fieldError(page)).toHaveText(REQUIRED_MESSAGE);
  });
});

// ---------------------------------------------------------------------------
// Recusas do servidor
// ---------------------------------------------------------------------------

test.describe("o servidor recusa o telefone", () => {
  test("a recusa de validação aparece no campo, não numa faixa solta na tela", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [PROFILE_ROUTE]: {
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
      [PROFILE_ROUTE]: { status: 500, body: apiError("SERVER_ERROR", "boom") },
    });
    await page.goto(PROFILE_URL);

    await phoneField(page).fill("11988887777");
    await saveButton(page).click();

    await expect(page.getByRole("main").getByRole("alert")).toHaveText(FALLBACK_MESSAGE);
    // Sem `details`, culpar o campo mandaria o cliente corrigir um número certo.
    await expect.soft(fieldError(page)).toHaveCount(0);
    await expect.soft(phoneField(page)).toHaveValue("(11) 98888-7777");
    await expect.soft(saveButton(page)).toBeEnabled();

    await mockProxy(page, { [PROFILE_ROUTE]: { body: savedProfile("(11) 98888-7777") } });
    await saveButton(page).click();

    await expect(page.getByText("Telefone atualizado.")).toBeVisible();
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  });

  test("conexão caída avisa da conexão em vez de deixar o botão parado sem resposta", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    // Sem handler correspondente, `mockProxy` aborta a requisição: é a queda de
    // rede vista pelo cliente.
    await mockProxy(page, {});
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

    const main = page.getByRole("main");
    await expect.soft(main).not.toContainText("R$");
    await expect.soft(main).not.toContainText(/prontuário/i);
    await expect.soft(main).not.toContainText(/comissão/i);
    await expect.soft(main).not.toContainText(/pagamento/i);
    // Trocar e-mail e senha ficou de fora: a tela precisa dizer isso, senão o
    // cliente procura um campo que não existe.
    await expect
      .soft(main)
      .toContainText("Para trocar seu e-mail ou sua senha, fale com a clínica.");
    await expect.soft(page.getByLabel("E-mail")).toHaveCount(0);
    await expect.soft(page.getByLabel("Senha")).toHaveCount(0);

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
