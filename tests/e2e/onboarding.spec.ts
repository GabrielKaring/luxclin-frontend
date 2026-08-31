import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";


const INVITE_TITLE = "Abra o link que enviamos por e-mail";
// Quem tem o cadastro pendente e ainda não definiu senha cai no primeiro passo.
const RESUME_TITLE = "Defina sua senha";
const INVITE_MESSAGE =
  "O cadastro da clínica começa pelo convite enviado para o e-mail da compra. Sem esse link, não há por onde continuar aqui.";

const SIGNUP_ACTION = /criar|cadastrar|continuar|avançar|próximo|enviar/i;

async function expectNoSignupForm(page: Page): Promise<void> {
  await expect.soft(page.getByRole("textbox")).toHaveCount(0);
  await expect.soft(page.locator("form")).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: SIGNUP_ACTION })).toHaveCount(0);
  await expect.soft(page.locator("input[type=password]")).toHaveCount(0);
}

test("visitante sem convite recebe a orientação do e-mail, e não um cadastro para preencher", async ({
  page,
}) => {
  await page.goto("/onboarding");

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: INVITE_TITLE })).toBeVisible();
  await expect.soft(page.getByText(INVITE_MESSAGE)).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Luxclin" })).toBeVisible();
  await expect.soft(page.getByText("Cadastro da sua clínica")).toBeVisible();
  await expectNoSignupForm(page);

  await page.goto("/onboarding?token=");

  await expect(page.getByRole("heading", { name: INVITE_TITLE })).toBeVisible();
  await expect.soft(page.getByText("Validando seu convite...")).toHaveCount(0);
  await expectNoSignupForm(page);
});

test("não existe mais cadastro público: /register não responde por tela nenhuma", async ({
  page,
  context,
  request,
}) => {
  const anonymous = await request.get("/register", { maxRedirects: 0 });
  expect.soft(anonymous.status(), "visitante em /register").toBe(404);

  // A rota saiu também da lista de auth: com sessão ela não vira um redirect
  // para o dashboard, que esconderia o 404 de quem digitou o endereço antigo.
  await seedAuth(context, { role: "owner" });
  const authenticated = await context.request.get("/register", { maxRedirects: 0 });
  expect.soft(authenticated.status(), "usuário autenticado em /register").toBe(404);

  await page.goto("/register");

  await expectNoSignupForm(page);
});

test("onboarding pendente segura o dono no cadastro em vez de abrir o app", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner", fault: "onboarding-pending" });

  await page.goto("/dashboard");

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();
  // Nada do app privado vaza junto: nem o shell, nem o conteúdo do dashboard.
  await expect.soft(page.getByRole("complementary")).toHaveCount(0);
  await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);

  // Outra rota privada tem o mesmo desfecho — o desvio é do layout, não da tela.
  await page.goto("/appointments");

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();

  // E o onboarding não devolve de volta para a rota privada: sem laço.
  await page.reload();

  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();
});

test("com o cadastro concluído o app abre e o onboarding não se repete", async ({
  page,
  context,
}) => {
  // A API de hoje não manda `onboarding_completed`: ausente vale como concluído,
  // senão a suíte inteira aterrissaria no onboarding.
  await seedAuth(context, { role: "admin" });

  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/dashboard$/);
  await expect.soft(page.getByRole("complementary")).toBeVisible();

  await page.goto("/onboarding");

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: INVITE_TITLE })).toHaveCount(0);
});

test("sem convite na URL, o perfil indisponível avisa e reoferece a tela limpa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner", fault: "me-unavailable" });

  await page.goto("/onboarding");

  await expect(
    page.getByRole("heading", { name: "Não foi possível verificar seu cadastro" }),
  ).toBeVisible();
  // Sem perfil não dá para dizer se o cadastro está pendente: nem a orientação
  // do convite nem o dashboard podem tomar o lugar do aviso.
  await expect.soft(page.getByRole("heading", { name: INVITE_TITLE })).toHaveCount(0);
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  // A nova tentativa não inventa um convite que nunca esteve no endereço.
  await expect
    .soft(page.getByRole("link", { name: "Tentar novamente" }))
    .toHaveAttribute("href", "/onboarding");

  await page.getByRole("link", { name: "Tentar novamente" }).click();

  await expect(
    page.getByRole("heading", { name: "Não foi possível verificar seu cadastro" }),
  ).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
});
