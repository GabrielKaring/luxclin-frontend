import { expect, test, type APIRequestContext } from "@playwright/test";
import { seedAuth, seedOnboardingAuth } from "./fixtures/auth";

type Target = { url: string; label?: string };

type Markup = { attributes: string; content: string };

function tagsOf(html: string, tag: string): Markup[] {
  const found: Markup[] = [];
  const pattern = new RegExp(`<${tag}([^>]*)>([\\s\\S]*?)</${tag}>`, "g");

  for (const match of html.matchAll(pattern)) {
    found.push({ attributes: match[1], content: match[2] });
  }

  return found;
}

function submitButtons(html: string): Markup[] {
  return tagsOf(html, "button").filter((button) =>
    button.attributes.includes('type="submit"'),
  );
}

function textOf({ content }: Markup): string {
  return content.replace(/<[^>]*>/g, "").trim();
}

async function checkBarriers(
  request: APIRequestContext,
  { url, label }: Target,
): Promise<void> {
  const response = await request.get(url);
  expect.soft(response.status(), `${url} responde`).toBe(200);

  const html = await response.text();
  const forms = tagsOf(html, "form").filter(
    (form) => !form.attributes.includes("action="),
  );
  const submits = forms.flatMap((form) => submitButtons(form.content));

  for (const form of forms) {
    expect.soft(form.attributes, `${url}: <form> sem action`).toMatch(/\smethod="post"/i);
  }

  for (const submit of submits) {
    expect
      .soft(submit.attributes, `${url}: botão "${textOf(submit)}" do servidor`)
      .toMatch(/\sdisabled=""/);
  }

  if (label === undefined) return;

  expect
    .soft(
      submits.map(textOf),
      `${url} precisa entregar o botão "${label}" no HTML do servidor`,
    )
    .toContain(label);
}

test("formulários de senha chegam do servidor com POST e o envio bloqueado", async ({
  context,
}) => {
  await checkBarriers(context.request, { url: "/login", label: "Entrar" });
  await checkBarriers(context.request, {
    url: "/forgot-password",
    label: "Enviar link",
  });
  await checkBarriers(context.request, { url: "/reset-password?token=token-e2e" });

  await seedAuth(context, { role: "admin" });
  await checkBarriers(context.request, { url: "/settings" });
  await checkBarriers(context.request, {
    url: "/settings?section=security",
    label: "Salvar nova senha",
  });

  await seedAuth(context, { role: "client" });
  await checkBarriers(context.request, {
    url: "/portal/profile",
    label: "Salvar nova senha",
  });

  await seedOnboardingAuth(context, {
    step: "setting_password",
    tag: "html-do-servidor",
  });
  await checkBarriers(context.request, { url: "/onboarding", label: "Continuar" });
});

test("sem JavaScript, o login não envia a senha pela URL nem pelo POST de fallback", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();

  await page.goto("/login");
  const initialUrl = page.url();

  await page.getByLabel("E-mail").fill("ana@luxclin.app.br");
  await page.getByLabel("Senha").fill("batatinhA123#");
  await page.getByLabel("Senha").press("Enter");

  await expect(page.getByLabel("Senha")).toHaveValue("batatinhA123#");
  expect.soft(page.url(), "a submissão implícita não pode navegar").toBe(initialUrl);
  expect.soft(page.url()).not.toContain("password");
  expect.soft(page.url()).not.toContain("ana%40luxclin.app.br");

  const response = await context.request.post("/login", {
    form: { email: "ana@luxclin.app.br", password: "batatinhA123#" },
  });

  expect.soft(response.status(), "POST na própria rota recarrega a página").toBe(200);
  expect.soft(response.url()).not.toContain("password");

  await context.close();
});
