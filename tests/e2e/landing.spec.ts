import { expect, test } from "@playwright/test";

/**
 * Comportamento real da raiz pública: `src/app/(public)/page.tsx` faz
 * `redirect("/login")` e o middleware deixa um visitante não autenticado passar
 * para as rotas de auth, então acessar `/` aterrissa na tela de login.
 */
test("visitante não autenticado acessando a raiz aterrissa na tela de login", async ({
  page,
}) => {
  await page.goto("/");

  // A raiz pública redireciona para /login.
  await expect(page).toHaveURL(/\/login$/);

  // Âncoras acessíveis e estáveis da tela de login renderizam.
  await expect(page.getByRole("heading", { name: "Luxclin" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
});
