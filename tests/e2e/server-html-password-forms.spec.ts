import { expect, test, type APIRequestContext } from "@playwright/test";
import { seedAuth, seedOnboardingAuth } from "./fixtures/auth";

type Rota = { url: string; rotulo?: string };

type Marcacao = { atributos: string; conteudo: string };

function marcacoes(html: string, tag: string): Marcacao[] {
  const encontradas: Marcacao[] = [];
  const padrao = new RegExp(`<${tag}([^>]*)>([\\s\\S]*?)</${tag}>`, "g");

  for (const achado of html.matchAll(padrao)) {
    encontradas.push({ atributos: achado[1], conteudo: achado[2] });
  }

  return encontradas;
}

function botoesDeEnvio(html: string): Marcacao[] {
  return marcacoes(html, "button").filter((botao) =>
    botao.atributos.includes('type="submit"'),
  );
}

function textoDe({ conteudo }: Marcacao): string {
  return conteudo.replace(/<[^>]*>/g, "").trim();
}

async function conferirBarreiras(
  request: APIRequestContext,
  { url, rotulo }: Rota,
): Promise<void> {
  const resposta = await request.get(url);
  expect.soft(resposta.status(), `${url} responde`).toBe(200);

  const html = await resposta.text();
  const formularios = marcacoes(html, "form").filter(
    (formulario) => !formulario.atributos.includes("action="),
  );
  const envios = formularios.flatMap((formulario) => botoesDeEnvio(formulario.conteudo));

  for (const formulario of formularios) {
    expect
      .soft(formulario.atributos, `${url}: <form> sem action`)
      .toMatch(/\smethod="post"/i);
  }

  for (const envio of envios) {
    expect
      .soft(envio.atributos, `${url}: botão "${textoDe(envio)}" do servidor`)
      .toMatch(/\sdisabled=""/);
  }

  if (rotulo === undefined) return;

  expect
    .soft(
      envios.map(textoDe),
      `${url} precisa entregar o botão "${rotulo}" no HTML do servidor`,
    )
    .toContain(rotulo);
}

test("formulários de senha chegam do servidor com POST e o envio bloqueado", async ({
  context,
}) => {
  await conferirBarreiras(context.request, { url: "/login", rotulo: "Entrar" });
  await conferirBarreiras(context.request, {
    url: "/forgot-password",
    rotulo: "Enviar link",
  });
  await conferirBarreiras(context.request, { url: "/reset-password?token=token-e2e" });

  await seedAuth(context, { role: "admin" });
  await conferirBarreiras(context.request, {
    url: "/settings",
    rotulo: "Salvar nova senha",
  });

  await seedAuth(context, { role: "client" });
  await conferirBarreiras(context.request, {
    url: "/portal/profile",
    rotulo: "Salvar nova senha",
  });

  await seedOnboardingAuth(context, {
    step: "setting_password",
    tag: "html-do-servidor",
  });
  await conferirBarreiras(context.request, { url: "/onboarding", rotulo: "Continuar" });
});

test("sem JavaScript, o login não envia a senha pela URL nem pelo POST de fallback", async ({
  browser,
}) => {
  const contexto = await browser.newContext({ javaScriptEnabled: false });
  const pagina = await contexto.newPage();

  await pagina.goto("/login");
  const urlInicial = pagina.url();

  await pagina.getByLabel("E-mail").fill("ana@luxclin.app.br");
  await pagina.getByLabel("Senha").fill("batatinhA123#");
  await pagina.getByLabel("Senha").press("Enter");

  await expect(pagina.getByLabel("Senha")).toHaveValue("batatinhA123#");
  expect.soft(pagina.url(), "a submissão implícita não pode navegar").toBe(urlInicial);
  expect.soft(pagina.url()).not.toContain("password");
  expect.soft(pagina.url()).not.toContain("ana%40luxclin.app.br");

  const resposta = await contexto.request.post("/login", {
    form: { email: "ana@luxclin.app.br", password: "batatinhA123#" },
  });

  expect.soft(resposta.status(), "POST na própria rota recarrega a página").toBe(200);
  expect.soft(resposta.url()).not.toContain("password");

  await contexto.close();
});
