import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

test.describe("login com sucesso", () => {
  test("admin autentica e é redirecionado para /dashboard", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("admin@luxclin.app.br");
    await page.getByLabel("Senha").fill("password");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("cliente autentica e é redirecionado para /portal", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("cliente@luxclin.app.br");
    await page.getByLabel("Senha").fill("password");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/portal$/);
  });

  test("entrar de novo solta o freio de renovação deixado pela sessão anterior", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      {
        name: "session_retry",
        value: "1",
        domain: "localhost",
        path: "/",
        httpOnly: false,
      },
    ]);

    await page.goto("/login");
    await page.getByLabel("E-mail").fill("admin@luxclin.app.br");
    await page.getByLabel("Senha").fill("password");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    const jar = Object.fromEntries((await context.cookies()).map((c) => [c.name, c.value]));
    expect.soft(jar).not.toHaveProperty("session_retry");
    
    await context.addCookies([
      {
        name: "access_token",
        value: "stale-access-token",
        domain: "localhost",
        path: "/",
        httpOnly: false,
      },
    ]);

    await page.goto("/appointments");

    await expect(page).toHaveURL(/\/appointments(\?|$)/);
    await expect(page.getByRole("button", { name: "Novo agendamento" })).toBeVisible();
  });
});

test.describe("login inválido", () => {
  test("credencial incorreta exibe a mensagem de erro do contrato", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("admin@luxclin.app.br");
    await page.getByLabel("Senha").fill("senhaerrada");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  });

  test("credencial incorreta não redireciona (permanece em /login)", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("admin@luxclin.app.br");
    await page.getByLabel("Senha").fill("senhaerrada");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("form de login — validação client-side", () => {
  test("submeter vazio exibe erro obrigatório por campo em pt-BR", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByRole("button", { name: "Entrar" }).click();

    // email vazio reprova em `.email()`; senha vazia reprova em `.min(8)`.
    await expect(page.getByText("E-mail inválido")).toBeVisible();
    await expect(
      page.getByText("A senha deve ter no mínimo 8 caracteres"),
    ).toBeVisible();
  });

  test("e-mail com formato inválido exibe erro de formato e não o de senha", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("user@domain");
    await page.getByLabel("Senha").fill("senhaValida123");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByText("E-mail inválido")).toBeVisible();
    await expect(
      page.getByText("A senha deve ter no mínimo 8 caracteres"),
    ).toHaveCount(0);
  });

  test("senha curta exibe erro de mínimo e não o de e-mail", async ({
    page,
  }) => {
    await page.goto("/login");

    await page.getByLabel("E-mail").fill("usuario@luxclin.app.br");
    await page.getByLabel("Senha").fill("123");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(
      page.getByText("A senha deve ter no mínimo 8 caracteres"),
    ).toBeVisible();
    await expect(page.getByText("E-mail inválido")).toHaveCount(0);
  });
});

test.describe("middleware — proteção de rotas", () => {
  test("rota privada sem sessão redireciona para /login", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
  });

  test("sessão semeada libera a rota e o layout renderiza o usuário do papel", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto("/dashboard");

    await expect(page.getByText("Admin E2E")).toBeVisible();
  });

  test("usuário autenticado em rota de auth é redirecionado para /dashboard", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto("/login");

    await expect(page).toHaveURL(/\/dashboard$/);
  });
});


test.describe("logout", () => {
  test("cliente sai pela UI do portal e volta para /login", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    await page.goto("/portal");

    await page.getByRole("button", { name: "Sair" }).click();

    await expect(page).toHaveURL(/\/login$/);
  });
});

const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

test.describe("logout na área privada", () => {
  test("o rodapé da sidebar oferece a ação de sair ao usuário autenticado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");

    const sidebar = page.getByRole("complementary");

    await expect(sidebar.getByRole("button", { name: "Sair" })).toBeVisible();
  });

  test("sair pela sidebar leva o usuário para /login", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");

    await page.getByRole("complementary").getByRole("button", { name: "Sair" }).click();

    await expect(page).toHaveURL(/\/login$/);
  });

  test("depois de sair, a sessão acabou e a rota privada volta a ser barrada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");

    await page.getByRole("complementary").getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
  });

  test("sair apaga os cookies de sessão do navegador", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.goto("/dashboard");

    await page.getByRole("complementary").getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login$/);

    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect(names).not.toContain("access_token");
    expect(names).not.toContain("refresh_token");
  });

  test("sair revoga o token no backend, não só apaga o cookie", async ({
    page,
    context,
    request,
  }) => {
    // O registro do stub é cumulativo e o stub é reaproveitado entre execuções
    // locais: a asserção precisa ser sobre o INCREMENTO produzido por este
    // clique, senão um resíduo de execução anterior mantém o teste verde mesmo
    // que o front pare de chamar POST /api/v1/auth/logout. O papel `owner` é
    // exclusivo deste caso, então nenhum worker paralelo mexe nesta contagem.
    const ownerLogouts = async (): Promise<number> => {
      const response = await request.get(`${STUB_URL}/__e2e/logout-calls`);
      const { roles } = (await response.json()) as { roles: string[] };
      return roles.filter((role) => role === "owner").length;
    };

    const before = await ownerLogouts();

    await seedAuth(context, { role: "owner" });
    await page.goto("/dashboard");

    await page.getByRole("complementary").getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login$/);

    expect(await ownerLogouts()).toBe(before + 1);
  });
});
