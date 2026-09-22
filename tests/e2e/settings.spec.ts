import { expect, test } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { CLINIC_TIMEZONE, IDS } from "./stub/fixtures";

const ROSTER = {
  data: [
    {
      id: IDS.userOwner,
      name: "Owner E2E",
      email: "owner@luxclin.app.br",
      roles: ["owner"],
      is_active: true,
      pending_activation: false,
    },
    {
      id: IDS.userAdmin,
      name: "Admin E2E",
      email: "admin@luxclin.app.br",
      roles: ["admin"],
      is_active: true,
      pending_activation: false,
    },
    {
      id: IDS.userProfessional,
      name: "Profissional E2E",
      email: "profissional@luxclin.app.br",
      roles: ["professional"],
      is_active: false,
      pending_activation: false,
    },
    {
      id: IDS.userReceptionist,
      name: "Recepção E2E",
      email: "recepcao@luxclin.app.br",
      roles: ["receptionist"],
      is_active: true,
      pending_activation: true,
    },
    {
      id: "88888888-8888-4888-8888-888888888885",
      name: "Marketing E2E",
      email: "marketing@luxclin.app.br",
      roles: ["marketing"],
      is_active: true,
      pending_activation: false,
    },
  ],
  meta: { current_page: 1, last_page: 1, per_page: 15, total: 5 },
};

// ---------------------------------------------------------------------------
// Gestão de usuários — lista carrega a equipe do stub
// ---------------------------------------------------------------------------

test.describe("configurações — gestão de usuários", () => {
  test("lista renderiza os usuários da equipe com papel e status", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings?section=team");

    // STAFF do stub: owner/admin/professional/receptionist.
    await expect(page.getByRole("cell", { name: "Owner E2E", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "admin@luxclin.app.br" })).toBeVisible();

    // getRoleLabel(roles[0]) -> ROLE_LABELS: professional => "Profissional".
    await expect(page.getByRole("cell", { name: "Profissional", exact: true })).toBeVisible();

    // receptionist tem pending_activation=true no stub -> StatusBadge.
    await expect(page.getByText("Aguardando ativação")).toBeVisible();
  });

  test("tabela mantém as cinco colunas, o estado de cada chave e o lápis em todas as linhas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/users",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(ROSTER),
        });
      },
    );
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/me",
      async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { ...ROSTER.data[1], clinic: { timezone: CLINIC_TIMEZONE } } }),
        });
      },
    );

    await page.goto("/settings?section=team");

    const table = page.getByRole("table", { name: "Usuários da clínica" });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Nome",
      "E-mail",
      "Papel",
      "Ativo",
      "Ações",
    ]);

    const owner = table.getByRole("row", { name: /Owner E2E/ });
    const inactive = table.getByRole("row", { name: /Profissional E2E/ });
    const pending = table.getByRole("row", { name: /Recepção E2E/ });
    const unknownRole = table.getByRole("row", { name: /Marketing E2E/ });

    await expect.soft(owner).toContainText("Proprietário");
    await expect
      .soft(owner.getByRole("switch", { name: "Usuário ativo: Owner E2E" }))
      .toHaveAttribute("aria-checked", "true");
    await expect
      .soft(inactive.getByRole("switch", { name: "Usuário ativo: Profissional E2E" }))
      .toHaveAttribute("aria-checked", "false");
    await expect.soft(pending.getByText("Aguardando ativação")).toBeVisible();
    await expect.soft(unknownRole).toContainText("marketing");

    await expect(table.getByRole("button", { name: /^Editar / })).toHaveCount(5);
  });

  test("abrir 'Convidar usuário' e submeter envia o papel escolhido e exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const payloads: Record<string, unknown>[] = [];

    page.on("request", (req) => {
      if (req.method() !== "POST") return;
      if (new URL(req.url()).pathname !== "/api/proxy/api/v1/users") return;
      payloads.push(req.postDataJSON() as Record<string, unknown>);
    });
    await page.goto("/settings?section=team");

    await page.getByRole("button", { name: "Convidar usuário" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Convidar usuário")).toBeVisible();
    await dialog.getByLabel("Nome").fill("Novo Colaborador");
    await dialog.getByLabel("E-mail").fill("novo@luxclin.app.br");
    await dialog.getByLabel("Papel").click();
    await page.getByRole("option", { name: "Administrador" }).click();
    await page.getByRole("button", { name: "Enviar convite" }).click();

    await expect(page.getByText("Convite enviado com sucesso.")).toBeVisible();
    expect(payloads).toEqual([
      { name: "Novo Colaborador", email: "novo@luxclin.app.br", role: "admin" },
    ]);
  });

  test("nome curto reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings?section=team");

    await page.getByRole("button", { name: "Convidar usuário" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome").fill("A");
    await dialog.getByLabel("E-mail").fill("naoenviado@luxclin.app.br");
    await page.getByRole("button", { name: "Enviar convite" }).click();

    // createUserSchema: name.min(2) -> "Nome deve ter ao menos 2 caracteres".
    await expect(page.getByText("Nome deve ter ao menos 2 caracteres")).toBeVisible();
    await expect(page.getByText("Convite enviado com sucesso.")).toHaveCount(0);
  });

  test("erro do backend ao convidar exibe a mensagem específica por campo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings?section=team");

    await page.getByRole("button", { name: "Convidar usuário" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome").fill("Duplicado E2E");
    await dialog.getByLabel("E-mail").fill("duplicado@luxclin.app.br");

    // Override só do POST: 422 com details -> parseApiError pega a 1ª mensagem.
    await mockProxy(page, {
      "POST api/v1/users": {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Dados inválidos.", {
          email: ["O e-mail já está em uso."],
        }),
      },
    });
    await page.getByRole("button", { name: "Enviar convite" }).click();

    await expect(page.getByText("O e-mail já está em uso.")).toBeVisible();
  });
});

const DAY_LABELS = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
] as const;

const SETTINGS_ROUTE = "**/api/proxy/api/v1/clinic/settings";

type PayloadDay = {
  weekday: number;
  is_open: boolean;
  opening_time: string | null;
  closing_time: string | null;
};

type PutBody = { timezone?: string; business_hours?: PayloadDay[] } & Record<string, unknown>;

function json(body: unknown, status = 200) {
  return { status, contentType: "application/json", body: JSON.stringify(body) };
}

async function capturePut(page: import("@playwright/test").Page): Promise<() => PutBody | null> {
  let captured: PutBody | null = null;

  await page.route(SETTINGS_ROUTE, async (route) => {
    const request = route.request();
    if (request.method() === "PUT") {
      captured = JSON.parse(request.postData() ?? "null") as PutBody;
    }
    await route.continue();
  });

  return () => captured;
}

function fieldBox(page: import("@playwright/test").Page, label: string) {
  return page.getByLabel(label).locator("..");
}

test.describe("configurações — dias e horários de atendimento", () => {
  test("carrega os sete dias com a configuração do backend e salva as alterações de cada linha", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const putBody = await capturePut(page);
    await page.goto("/settings");

    await expect(
      page.getByRole("heading", { name: "Dias e horários de atendimento" }),
    ).toBeVisible();

    for (const label of DAY_LABELS) {
      await expect
        .soft(page.getByRole("checkbox", { name: label, exact: true }))
        .toBeVisible();
    }
    await expect
      .soft(page.getByRole("checkbox", { name: "Domingo", exact: true }))
      .not.toBeChecked();
    await expect
      .soft(page.getByRole("checkbox", { name: "Segunda-feira", exact: true }))
      .toBeChecked();
    await expect
      .soft(page.getByRole("checkbox", { name: "Sábado", exact: true }))
      .toBeChecked();

    await expect.soft(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");
    await expect.soft(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");
    await expect.soft(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
    // Dia fechado: sem janela no payload, o select fica em branco e desabilitado.
    await expect.soft(page.getByLabel("Abertura de Domingo")).toHaveValue("");
    await expect.soft(page.getByLabel("Abertura de Domingo")).toBeDisabled();

    // Abrir um dia fechado e reduzir a janela de outro.
    await page.getByRole("checkbox", { name: "Domingo", exact: true }).click();
    await page.getByLabel("Abertura de Domingo").selectOption("09:00");
    await page.getByLabel("Fechamento de Domingo").selectOption("13:00");
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("17:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    const days = putBody()?.business_hours;
    expect(days).toHaveLength(7);
    expect(days?.map((day) => day.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(days?.[0]).toEqual({
      weekday: 0,
      is_open: true,
      opening_time: "09:00",
      closing_time: "13:00",
    });
    expect(days?.[1]).toEqual({
      weekday: 1,
      is_open: true,
      opening_time: "08:00",
      closing_time: "17:00",
    });
    expect(days?.[6]).toEqual({
      weekday: 6,
      is_open: true,
      opening_time: "08:00",
      closing_time: "12:00",
    });
  });

  test("desmarcar um dia desabilita os horários, envia o dia sem janela e ele volta fechado ao recarregar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Ida e volta contra um estado que persiste: o PUT vira o novo GET, que é o
    // que faz o dia fechado continuar fechado ao recarregar a tela.
    let stored: { id: string; timezone: string; business_hours: PayloadDay[] } | null = null;
    let sent: PutBody | null = null;

    await page.route(SETTINGS_ROUTE, async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        sent = JSON.parse(request.postData() ?? "null") as PutBody;
        stored = {
          id: "clinic-e2e",
          timezone: sent.timezone as string,
          business_hours: sent.business_hours as PayloadDay[],
        };
        await route.fulfill(json({ data: { ...stored, flagged_for_review: [] } }));
        return;
      }
      if (stored) {
        await route.fulfill(json({ data: stored }));
        return;
      }
      await route.continue();
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Sexta-feira")).toHaveValue("08:00");

    await page.getByRole("checkbox", { name: "Sexta-feira", exact: true }).click();
    await expect(page.getByLabel("Abertura de Sexta-feira")).toBeDisabled();
    await expect(page.getByLabel("Fechamento de Sexta-feira")).toBeDisabled();
    // Os outros dias seguem editáveis.
    await expect(page.getByLabel("Abertura de Quinta-feira")).toBeEnabled();

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    // O horário do dia desmarcado é ignorado no envio.
    expect((sent as PutBody | null)?.business_hours?.[5]).toEqual({
      weekday: 5,
      is_open: false,
      opening_time: null,
      closing_time: null,
    });

    await page.reload();
    await expect(
      page.getByRole("checkbox", { name: "Sexta-feira", exact: true }),
    ).not.toBeChecked();
    await expect.soft(page.getByLabel("Abertura de Sexta-feira")).toBeDisabled();
    await expect.soft(page.getByLabel("Abertura de Sexta-feira")).toHaveValue("");
    await expect.soft(page.getByLabel("Fechamento de Sexta-feira")).toHaveValue("");
    // Os demais dias continuam como estavam.
    await expect.soft(page.getByLabel("Fechamento de Quinta-feira")).toHaveValue("18:00");
  });

  test("422 de um dia aparece no campo daquele dia, sem toast genérico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Payload que o Zod ACEITA (a grade do stub é válida) — assim a mensagem só
    // pode ter vindo do servidor. A chave usa o índice do array: 3 = quarta.
    const backendMessage = "O fechamento conflita com um agendamento já marcado.";
    await page.route(SETTINGS_ROUTE, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      await route.fulfill(
        json(
          {
            error: true,
            code: "VALIDATION_ERROR",
            message: "Os dados informados são inválidos.",
            details: { "business_hours.3.closing_time": [backendMessage] },
          },
          422,
        ),
      );
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Quarta-feira")).toHaveValue("18:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    // A mensagem cai no campo que a originou — fechamento de quarta.
    await expect(
      fieldBox(page, "Fechamento de Quarta-feira").getByText(backendMessage),
    ).toBeVisible();
    await expect
      .soft(fieldBox(page, "Abertura de Quarta-feira").getByText(backendMessage))
      .toHaveCount(0);
    await expect
      .soft(fieldBox(page, "Fechamento de Terça-feira").getByText(backendMessage))
      .toHaveCount(0);

    // Nada de toast genérico engolindo a validação por campo.
    await expect.soft(page.getByText("Os dados informados são inválidos.")).toHaveCount(0);
    await expect
      .soft(page.getByText("Erro ao salvar as configurações da clínica."))
      .toHaveCount(0);
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);
  });

  test("422 de 'pelo menos um dia' aparece acima da grade com a mensagem do backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Mensagem com ponto final: distingue a do backend da do Zod (sem ponto),
    // e a grade enviada é válida pro cliente, então o Zod não intercepta.
    const backendMessage = "A clínica precisa atender em pelo menos um dia da semana.";
    await page.route(SETTINGS_ROUTE, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      await route.fulfill(
        json(
          {
            error: true,
            code: "VALIDATION_ERROR",
            message: "Os dados informados são inválidos.",
            details: { business_hours: [backendMessage] },
          },
          422,
        ),
      );
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    const gridError = page.getByText(backendMessage, { exact: true });
    await expect(gridError).toBeVisible();

    // "Acima da grade": antes do cabeçalho de colunas e da primeira linha.
    const errorBox = await gridError.boundingBox();
    const headerBox = await page.getByText("Dia", { exact: true }).boundingBox();
    const firstRowBox = await page
      .getByRole("checkbox", { name: "Domingo", exact: true })
      .boundingBox();
    expect(errorBox!.y).toBeLessThan(headerBox!.y);
    expect(errorBox!.y).toBeLessThan(firstRowBox!.y);

    await expect.soft(page.getByText("Os dados informados são inválidos.")).toHaveCount(0);
  });

  test("422 cuja chave não tem campo na tela avisa em toast, e o corpo sem detalhes também retorna algo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Duas respostas 422 em sequência no mesmo formulário: a primeira aponta uma
    // chave que a grade não desenha, a segunda nem detalha o que falhou. Em
    // nenhuma das duas o clique em Salvar pode ficar sem retorno na tela.
    const weekdayMessage = "O dia da semana informado não existe.";
    let attempt = 0;

    await page.route(SETTINGS_ROUTE, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      attempt += 1;
      await route.fulfill(
        json(
          attempt === 1
            ? {
                error: true,
                code: "VALIDATION_ERROR",
                message: "Os dados informados são inválidos.",
                details: { "business_hours.2.weekday": [weekdayMessage] },
              }
            : {
                error: true,
                code: "VALIDATION_ERROR",
                message: "Os dados informados são inválidos.",
              },
          422,
        ),
      );
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Terça-feira")).toHaveValue("08:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    await expect(page.getByText(weekdayMessage)).toBeVisible();
    // A mensagem é do dia inteiro, não de um dos dois horários da terça.
    await expect
      .soft(fieldBox(page, "Abertura de Terça-feira").getByText(weekdayMessage))
      .toHaveCount(0);
    await expect
      .soft(fieldBox(page, "Fechamento de Terça-feira").getByText(weekdayMessage))
      .toHaveCount(0);
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);

    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    await expect(
      page.getByText("Erro ao salvar as configurações da clínica."),
    ).toBeVisible();
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);
    expect(attempt).toBe(2);
  });

  test("422 que mistura chave da tela com chave sem campo mostra a validação no campo que a originou", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    const openingMessage = "A abertura precisa ser antes do fechamento.";
    await page.route(SETTINGS_ROUTE, async (route) => {
      if (route.request().method() !== "PUT") return route.continue();
      await route.fulfill(
        json(
          {
            error: true,
            code: "VALIDATION_ERROR",
            message: "Os dados informados são inválidos.",
            details: {
              "business_hours.4.is_open": ["O dia precisa estar aberto."],
              "business_hours.4.opening_time": [openingMessage],
            },
          },
          422,
        ),
      );
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Quinta-feira")).toHaveValue("08:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    await expect(
      fieldBox(page, "Abertura de Quinta-feira").getByText(openingMessage),
    ).toBeVisible();
    await expect.soft(page.getByText("Os dados informados são inválidos.")).toHaveCount(0);
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);
  });

  test("ignora opening_time/closing_time do nível da clínica na leitura e no envio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Payload com a janela única legada em valores que NÃO existem na grade: se
    // a tela ainda a lesse, algum select mostraria 05:00/23:00.
    let sent: PutBody | null = null;
    await page.route(SETTINGS_ROUTE, async (route) => {
      const request = route.request();
      if (request.method() === "PUT") {
        sent = JSON.parse(request.postData() ?? "null") as PutBody;
        return route.continue();
      }
      await route.fulfill(
        json({
          data: {
            id: "clinic-e2e",
            timezone: "America/Sao_Paulo",
            opening_time: "05:00",
            closing_time: "23:00",
            business_hours: [
              { weekday: 0, is_open: false, opening_time: null, closing_time: null },
              { weekday: 1, is_open: true, opening_time: "07:00", closing_time: "19:00" },
              { weekday: 2, is_open: true, opening_time: "07:00", closing_time: "19:00" },
              { weekday: 3, is_open: true, opening_time: "07:00", closing_time: "19:00" },
              { weekday: 4, is_open: true, opening_time: "07:00", closing_time: "19:00" },
              { weekday: 5, is_open: true, opening_time: "07:00", closing_time: "19:00" },
              { weekday: 6, is_open: false, opening_time: null, closing_time: null },
            ],
          },
        }),
      );
    });

    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("07:00");

    for (const label of DAY_LABELS) {
      await expect.soft(page.getByLabel(`Abertura de ${label}`)).not.toHaveValue("05:00");
      await expect.soft(page.getByLabel(`Fechamento de ${label}`)).not.toHaveValue("23:00");
    }

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    // O PUT leva só o fuso e a grade — a janela única não volta pro backend.
    expect(Object.keys((sent as PutBody | null) ?? {}).sort()).toEqual([
      "business_hours",
      "timezone",
    ]);
  });

  test("payload sem a grade degrada para sete dias fechados e o cliente barra o envio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // Contrato antigo, sem `business_hours`: a tela não pode quebrar.
    await page.route(SETTINGS_ROUTE, async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      await route.fulfill(
        json({ data: { id: "clinic-e2e", timezone: "America/Sao_Paulo" } }),
      );
    });

    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Dias e horários de atendimento" }),
    ).toBeVisible();

    for (const label of DAY_LABELS) {
      await expect
        .soft(page.getByRole("checkbox", { name: label, exact: true }))
        .not.toBeChecked();
      await expect.soft(page.getByLabel(`Abertura de ${label}`)).toBeDisabled();
      await expect.soft(page.getByLabel(`Abertura de ${label}`)).toHaveValue("");
    }

    // Nenhum dia aberto: o Zod barra antes de chegar no backend (mensagem sem
    // ponto final, ao contrário da do servidor).
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(
      page.getByText("A clínica precisa atender em pelo menos um dia da semana", {
        exact: true,
      }),
    ).toBeVisible();
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);

    // Reabrir um dia sem escolher horário também é barrado, campo a campo.
    await page.getByRole("checkbox", { name: "Domingo", exact: true }).click();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(
      fieldBox(page, "Abertura de Domingo").getByText("Informe o horário de abertura"),
    ).toBeVisible();
    await expect
      .soft(fieldBox(page, "Fechamento de Domingo").getByText("Informe o horário de fechamento"))
      .toBeVisible();
    await expect.soft(page.getByText("Dias de atendimento atualizados.")).toHaveCount(0);
  });
});

const BUSINESS_DAY_LABELS = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
] as const;

/**
 * O botão de cópia de uma linha. São sete botões com o mesmo texto visível, e o
 * nome acessível (`aria-label`) é o que distingue de qual dia cada um copia.
 */
function copyButton(page: import("@playwright/test").Page, label: string) {
  return page.getByRole("button", {
    name: `Copiar o horário de ${label} para segunda a sexta`,
    exact: true,
  });
}

/**
 * Estado do alternador "atende ou não atende" dos sete dias — o invariante da
 * cópia: ela leva horário, nunca abre nem fecha dia.
 */
async function openFlags(page: import("@playwright/test").Page) {
  const flags: Record<string, boolean> = {};

  for (const label of DAY_LABELS) {
    flags[label] = await page
      .getByRole("checkbox", { name: label, exact: true })
      .isChecked();
  }

  return flags;
}

test.describe("configurações — copiar horário para os dias úteis", () => {
  test("copia abertura e fechamento da segunda para os demais dias úteis, sem tocar em sábado, domingo nem nos alternadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const putBody = await capturePut(page);
    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");

    const flagsBefore = await openFlags(page);

    // Texto visível único para as sete linhas (separador en dash), com o nome
    // acessível dizendo de qual dia se copia.
    await expect
      .soft(copyButton(page, "Segunda-feira"))
      .toHaveText("Copiar para seg–sex");

    await page.getByLabel("Abertura de Segunda-feira").selectOption("07:00");
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("19:00");
    await copyButton(page, "Segunda-feira").click();

    // Terça a sexta recebem a janela da segunda…
    for (const label of BUSINESS_DAY_LABELS) {
      await expect.soft(page.getByLabel(`Abertura de ${label}`)).toHaveValue("07:00");
      await expect.soft(page.getByLabel(`Fechamento de ${label}`)).toHaveValue("19:00");
    }

    // …e o que está fora de seg–sex não é alvo.
    await expect.soft(page.getByLabel("Abertura de Sábado")).toHaveValue("08:00");
    await expect.soft(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
    await expect.soft(page.getByLabel("Abertura de Domingo")).toHaveValue("");
    await expect.soft(page.getByLabel("Fechamento de Domingo")).toHaveValue("");

    // Nenhum alternador mudou: sábado meio-período e domingo fechado seguem iguais.
    expect(await openFlags(page)).toEqual(flagsBefore);

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    expect(putBody()?.business_hours).toEqual([
      { weekday: 0, is_open: false, opening_time: null, closing_time: null },
      { weekday: 1, is_open: true, opening_time: "07:00", closing_time: "19:00" },
      { weekday: 2, is_open: true, opening_time: "07:00", closing_time: "19:00" },
      { weekday: 3, is_open: true, opening_time: "07:00", closing_time: "19:00" },
      { weekday: 4, is_open: true, opening_time: "07:00", closing_time: "19:00" },
      { weekday: 5, is_open: true, opening_time: "07:00", closing_time: "19:00" },
      { weekday: 6, is_open: true, opening_time: "08:00", closing_time: "12:00" },
    ]);
  });

  test("copia a partir do sábado — um dia que não é útil — sem alterar o próprio sábado nem o domingo fechado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const putBody = await capturePut(page);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");

    const flagsBefore = await openFlags(page);

    await copyButton(page, "Sábado").click();

    for (const label of BUSINESS_DAY_LABELS) {
      await expect.soft(page.getByLabel(`Abertura de ${label}`)).toHaveValue("08:00");
      await expect.soft(page.getByLabel(`Fechamento de ${label}`)).toHaveValue("12:00");
    }

    // A origem não é alterada pela própria cópia.
    await expect.soft(page.getByLabel("Abertura de Sábado")).toHaveValue("08:00");
    await expect.soft(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");
    // Domingo não é alvo e continua fechado e sem janela.
    await expect.soft(page.getByLabel("Abertura de Domingo")).toHaveValue("");
    expect(await openFlags(page)).toEqual(flagsBefore);

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    expect(putBody()?.business_hours?.map((day) => day.closing_time)).toEqual([
      null,
      "12:00",
      "12:00",
      "12:00",
      "12:00",
      "12:00",
      "12:00",
    ]);
    expect(putBody()?.business_hours?.map((day) => day.is_open)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
  });

  test("dia útil fechado recebe o horário copiado sem reabrir, e a janela não vai no envio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const putBody = await capturePut(page);
    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Quarta-feira")).toHaveValue("08:00");

    await page.getByRole("checkbox", { name: "Quarta-feira", exact: true }).click();
    await expect(page.getByLabel("Abertura de Quarta-feira")).toBeDisabled();

    await page.getByLabel("Abertura de Segunda-feira").selectOption("09:00");
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("17:00");
    await copyButton(page, "Segunda-feira").click();

    await expect(page.getByLabel("Abertura de Quarta-feira")).toHaveValue("09:00");
    await expect.soft(page.getByLabel("Fechamento de Quarta-feira")).toHaveValue("17:00");
    await expect
      .soft(page.getByRole("checkbox", { name: "Quarta-feira", exact: true }))
      .not.toBeChecked();
    await expect.soft(page.getByLabel("Abertura de Quarta-feira")).toBeDisabled();

    await page.getByRole("checkbox", { name: "Quarta-feira", exact: true }).click();
    await expect(page.getByLabel("Abertura de Quarta-feira")).toBeEnabled();
    await expect.soft(page.getByLabel("Abertura de Quarta-feira")).toHaveValue("09:00");
    await page.getByRole("checkbox", { name: "Quarta-feira", exact: true }).click();

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    expect(putBody()?.business_hours?.[3]).toEqual({
      weekday: 3,
      is_open: false,
      opening_time: null,
      closing_time: null,
    });
    expect(putBody()?.business_hours?.[2]).toEqual({
      weekday: 2,
      is_open: true,
      opening_time: "09:00",
      closing_time: "17:00",
    });
  });

  test("botão fica desabilitado enquanto o dia de origem não tem os dois horários", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");

    await expect(copyButton(page, "Domingo")).toBeDisabled();
    // Um dia com os dois horários pode copiar.
    await expect.soft(copyButton(page, "Segunda-feira")).toBeEnabled();

    await page.getByRole("checkbox", { name: "Domingo", exact: true }).click();
    await expect(page.getByLabel("Abertura de Domingo")).toBeEnabled();
    // Aberto, mas ainda sem horário escolhido.
    await expect(copyButton(page, "Domingo")).toBeDisabled();

    await page.getByLabel("Abertura de Domingo").selectOption("09:00");
    // Só metade da janela ainda não copia.
    await expect(copyButton(page, "Domingo")).toBeDisabled();

    await page.getByLabel("Fechamento de Domingo").selectOption("13:00");
    await expect(copyButton(page, "Domingo")).toBeEnabled();

    await copyButton(page, "Domingo").click();
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("09:00");
    await expect.soft(page.getByLabel("Fechamento de Sexta-feira")).toHaveValue("13:00");
  });

  test("dia sem atendimento não copia a própria janela, mesmo com os dois horários lembrados", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");

    await expect(copyButton(page, "Segunda-feira")).toBeEnabled();

    // Fechar o dia não apaga a janela da tela — é justamente por ela continuar
    // lá que a cópia precisaria estar barrada: a clínica não atende nesse dia.
    await page.getByRole("checkbox", { name: "Segunda-feira", exact: true }).click();
    await expect.soft(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");
    await expect.soft(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");
    await expect(copyButton(page, "Segunda-feira")).toBeDisabled();

    // A terça (aberta) segue podendo copiar: o bloqueio é do dia fechado, não da grade.
    await expect.soft(copyButton(page, "Terça-feira")).toBeEnabled();

    // Reabrir devolve a cópia, e ela leva o horário lembrado.
    await page.getByRole("checkbox", { name: "Segunda-feira", exact: true }).click();
    await expect(copyButton(page, "Segunda-feira")).toBeEnabled();

    await page.getByLabel("Abertura de Segunda-feira").selectOption("10:00");
    await copyButton(page, "Segunda-feira").click();
    await expect(page.getByLabel("Abertura de Quarta-feira")).toHaveValue("10:00");
  });

  test("no mobile os rótulos de coluna aparecem por linha sem virar nome acessível do campo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.setViewportSize({ width: 639, height: 900 });
    await page.goto("/settings");
    await expect(page.getByLabel("Abertura de Segunda-feira")).toHaveValue("08:00");

    await expect(page.getByText("Dia", { exact: true })).toBeHidden();

    const mondayOpening = page.getByLabel("Abertura de Segunda-feira");
    const mobileLabel = mondayOpening.locator("xpath=preceding-sibling::span[1]");
    await expect(mobileLabel).toHaveText("Abertura");
    await expect(mobileLabel).toBeVisible();
    await expect(mobileLabel).toHaveAttribute("aria-hidden", "true");

    await expect
      .soft(mondayOpening)
      .toHaveAccessibleName("Abertura de Segunda-feira");
    await expect
      .soft(page.getByLabel("Fechamento de Segunda-feira"))
      .toHaveAccessibleName("Fechamento de Segunda-feira");
    // O rótulo repetido em sete linhas não torna o campo ambíguo.
    await expect.soft(page.getByLabel("Abertura de Sábado")).toHaveCount(1);

    // E a cópia de horário segue utilizável no mobile.
    await copyButton(page, "Sábado").click();
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("12:00");
  });
});

type FlaggedDay = { weekday: number; count: number };

/**
 * O que o servidor devolve em cada salvamento, na ordem em que eles acontecem:
 * a lista de dias com agendamentos marcados, `"sem-campo"` para a resposta que
 * omite `flagged_for_review` por completo, ou `"erro"` para um salvamento que
 * não conclui. O último item se repete se o teste salvar mais vezes.
 *
 * O retorno é o contador de PUTs — o que permite afirmar que um clique NÃO
 * chegou a salvar, e não só que a tela não mudou.
 */
type SaveOutcome = FlaggedDay[] | "sem-campo" | "erro";

async function stageSaves(
  page: import("@playwright/test").Page,
  outcomes: SaveOutcome[],
): Promise<() => number> {
  let puts = 0;

  await page.route(SETTINGS_ROUTE, async (route) => {
    const request = route.request();
    if (request.method() !== "PUT") return route.continue();

    const outcome = outcomes[Math.min(puts, outcomes.length - 1)];
    puts += 1;

    if (outcome === "erro") {
      await route.fulfill(
        json({ error: true, code: "SERVER_ERROR", message: "Falha ao salvar." }, 500),
      );
      return;
    }

    // Devolve a grade que acabou de ser enviada: o formulário é reconfigurado
    // com a resposta, então ecoar mantém a tela coerente entre dois saves.
    const sent = JSON.parse(request.postData() ?? "null") as PutBody;
    await route.fulfill(
      json({
        data: {
          id: "clinic-e2e",
          timezone: sent.timezone,
          business_hours: sent.business_hours,
          ...(outcome === "sem-campo" ? {} : { flagged_for_review: outcome }),
        },
      }),
    );
  });

  return () => puts;
}

const REVIEW_TITLE = "Agendamentos precisam de revisão";
const SAVE_ERROR_TOAST = "Erro ao salvar as configurações da clínica.";

/** O aviso inteiro — título, contagem e botão de dispensar no mesmo bloco. */
function reviewBanner(page: import("@playwright/test").Page) {
  return page.getByText(REVIEW_TITLE, { exact: true }).locator("xpath=../..");
}

test.describe("configurações — agendamentos marcados para revisão ao salvar a grade", () => {
  test("fechar um dia e estreitar a janela de outro produzem o mesmo aviso, com a contagem de cada dia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    // Duas alterações de natureza diferente, uma em cada salvamento.
    const puts = await stageSaves(page, [
      [
        { weekday: 5, count: 4 },
        { weekday: 6, count: 2 },
      ],
      [{ weekday: 1, count: 3 }],
    ]);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");

    // Antes de salvar não há aviso nenhum.
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);

    // Primeiro gatilho: um dia deixa de ser atendido.
    await page.getByRole("checkbox", { name: "Sexta-feira", exact: true }).click();
    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    const banner = reviewBanner(page);
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Sexta-feira: 4 · Sábado: 2");
    await expect
      .soft(banner)
      .toContainText("voltaram para pendente");

    // O texto fala do efeito e não afirma o que mudou na grade — nada de
    // "ao fechar a sexta", que viraria mentira no gatilho de janela estreitada.
    const closedDayText = (await banner.innerText()).toLowerCase();
    expect.soft(closedDayText).not.toContain("fech");
    expect.soft(closedDayText).not.toContain("estreit");
    expect.soft(closedDayText).not.toContain("undefined");

    // Fica colado no botão que disparou o save, depois da grade — no mobile um
    // aviso no topo do card nasceria fora da viewport.
    const saveButton = page.getByRole("button", { name: "Salvar", exact: true });
    const lastRow = page.getByRole("checkbox", { name: "Sábado", exact: true });
    const bannerBox = await banner.boundingBox();
    expect.soft(bannerBox!.y).toBeGreaterThan((await lastRow.boundingBox())!.y);
    expect.soft(bannerBox!.y).toBeLessThan((await saveButton.boundingBox())!.y);

    // Segundo gatilho: dia segue aberto, só a janela encolhe.
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("12:00");
    await saveButton.click();

    // Mesmo aviso, mesma forma: só a contagem por dia muda.
    await expect(banner).toContainText("Segunda-feira: 3");
    await expect(banner).not.toContainText("Sexta-feira: 4");
    await expect.soft(banner).toContainText("voltaram para pendente");
    expect.soft((await banner.innerText()).toLowerCase()).not.toContain("estreit");

    // A posição relativa ao botão não depende da largura da tela.
    await page.setViewportSize({ width: 639, height: 900 });
    await expect(banner).toBeVisible();
    expect((await banner.boundingBox())!.y).toBeLessThan(
      (await saveButton.boundingBox())!.y,
    );

    expect(puts()).toBe(2);
  });

  test("resposta com lista vazia e resposta sem o campo não exibem aviso nenhum", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const puts = await stageSaves(page, [[], "sem-campo"]);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);

    // Contrato antigo, sem o campo na resposta: também não inventa aviso.
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("17:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect.poll(() => puts()).toBe(2);
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText(SAVE_ERROR_TOAST)).toHaveCount(0);
  });

  test("dispensar o aviso fecha o bloco sem disparar um novo salvamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const puts = await stageSaves(page, [[{ weekday: 0, count: 2 }]]);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    const banner = reviewBanner(page);
    await expect(banner).toContainText("Domingo: 2");
    expect(puts()).toBe(1);

    // O aviso mora dentro do <form>: um botão sem type explícito enviaria o
    // formulário e salvaria de novo só por ser dispensado.
    await banner.getByRole("button", { name: "Dispensar" }).click();
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);

    // Uma requisição disparada pelo clique já teria saído — e voltado — quando a
    // rede fica ociosa; o aviso reapareceria ao final dela.
    await page.waitForLoadState("networkidle");
    expect(puts()).toBe(1);
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);

    // Salvar de propósito é a testemunha do zero: o contador enxerga saves (vai a
    // 2) e, como ele é incrementado no momento em que a requisição sai, um save
    // escondido no "Dispensar" — emitido antes deste — já teria virado um 3.
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(banner).toContainText("Domingo: 2");
    expect(puts()).toBe(2);
  });

  test("salvamento que falha preserva a contagem anterior, e o sucesso seguinte sem marcados a limpa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const puts = await stageSaves(page, [[{ weekday: 0, count: 4 }], "erro", []]);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    const banner = reviewBanner(page);
    await expect(banner).toContainText("Domingo: 4");

    // O save falhou: os agendamentos do save anterior continuam pendentes no
    // backend, e a contagem não voltaria por nenhum outro caminho.
    await page.getByLabel("Fechamento de Segunda-feira").selectOption("17:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText(SAVE_ERROR_TOAST)).toBeVisible();
    await expect(banner).toContainText("Domingo: 4");

    // Sucesso sem nada marcado é o único caminho que apaga o aviso.
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText(REVIEW_TITLE, { exact: true })).toHaveCount(0);
    expect(puts()).toBe(3);
  });

  test("dia fora da semana na resposta ainda mostra a contagem, sem rótulo vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    // Contrato diz 0–6; se o backend escapar disso, o usuário não pode ler
    // "undefined: 2" no lugar de um dia.
    await stageSaves(page, [
      [
        { weekday: 9, count: 2 },
        { weekday: 6, count: 1 },
      ],
    ]);
    await page.goto("/settings");
    await expect(page.getByLabel("Fechamento de Segunda-feira")).toHaveValue("18:00");

    await page.getByRole("button", { name: "Salvar", exact: true }).click();

    const banner = reviewBanner(page);
    await expect(banner).toContainText("dia 9: 2 · Sábado: 1");
    expect((await banner.innerText()).toLowerCase()).not.toContain("undefined");
  });
});

const SETTINGS_PATH = "/api/proxy/api/v1/clinic/settings";
const USERS_PATH = "/api/proxy/api/v1/users";

type GatedCounts = { settings: number; users: number };

/**
 * Conta as requisições do navegador para as duas leituras que só existem quando
 * a tela monta as seções restritas. Contar é o que separa "a UI está escondida"
 * de "a chamada não saiu": um gate que renderiza `null` depois do hook esconde a
 * seção e ainda assim busca os dados — e leva 403 do backend.
 */
async function countGatedRequests(
  page: import("@playwright/test").Page,
): Promise<() => GatedCounts> {
  const counts: GatedCounts = { settings: 0, users: 0 };

  await page.route(
    (url) => url.pathname === SETTINGS_PATH || url.pathname.startsWith(USERS_PATH),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === SETTINGS_PATH) counts.settings += 1;
      else counts.users += 1;
      await route.continue();
    },
  );

  return () => ({ ...counts });
}

const ACCESS_DENIED_MESSAGE =
  "Seu perfil não tem acesso às configurações da clínica. Fale com um administrador se precisar dele.";

function accessDeniedTitle(page: import("@playwright/test").Page) {
  return page.getByRole("heading", { name: "Sem permissão de acesso" });
}

const SETTINGS_SUBTITLE = "Ajustes disponíveis para o seu perfil.";

const READ_FAILURE_MESSAGE =
  "Falhou a leitura do seu perfil, então não sabemos o que liberar.";

function readFailureTitle(page: import("@playwright/test").Page) {
  return page.getByRole("heading", { name: "Não foi possível carregar seu acesso" });
}

async function expectGatedSettingsScreen(
  page: import("@playwright/test").Page,
  counts: () => GatedCounts,
) {
  // A tela mostra o que se aplica ao perfil: quem não administra a clínica abre
  // direto na própria senha, sem um bloco anunciando o que não pode ver.
  await expect(page.getByRole("heading", { name: "Trocar minha senha" })).toBeVisible();
  await expect.soft(accessDeniedTitle(page)).toHaveCount(0);
  await expect.soft(page.getByText(ACCESS_DENIED_MESSAGE)).toHaveCount(0);
  await expect.soft(page.getByText(SETTINGS_SUBTITLE)).toBeVisible();
  await expect.soft(page.getByLabel("Senha atual", { exact: true })).toBeVisible();
  await expect
    .soft(page.getByRole("button", { name: "Salvar nova senha", exact: true }))
    .toBeEnabled();

  await expect.soft(readFailureTitle(page)).toHaveCount(0);

  await expect
    .soft(page.getByRole("heading", { name: "Configurações", exact: true }))
    .toBeVisible();
  await expect
    .soft(page.getByRole("navigation", { name: "Seções das configurações" }))
    .toHaveCount(0);

  await expect
    .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
    .toHaveCount(0);
  await expect
    .soft(page.getByRole("checkbox", { name: "Segunda-feira", exact: true }))
    .toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Salvar", exact: true })).toHaveCount(0);

  await expect.soft(page.getByText("Gestão de usuários")).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Convidar usuário" })).toHaveCount(0);
  await expect.soft(page.getByRole("cell", { name: "Owner E2E", exact: true })).toHaveCount(0);

  expect.soft(counts().settings).toBe(0);
  expect(counts().users).toBe(0);
}

test.describe("configurações — acesso por papel", () => {
  test("profissional que pede a seção da clínica abre só a própria senha e não busca configurações nem usuários", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings?section=clinic");

    await expectGatedSettingsScreen(page, counts);
  });

  test("recepcionista abre a tela só com a própria senha e ela não busca configurações nem usuários", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings");

    await expectGatedSettingsScreen(page, counts);
  });

  test("dono navega entre Clínica, Equipe, Notificações e Segurança pela URL, e as duas leituras saem", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings");

    const nav = page.getByRole("navigation", { name: "Seções das configurações" });
    await expect(nav.getByRole("button")).toHaveText([
      "Clínica",
      "Equipe",
      "Notificações",
      "Segurança",
    ]);
    await expect
      .soft(nav.getByRole("button", { name: "Clínica", exact: true }))
      .toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", { name: "Dias e horários de atendimento" }),
    ).toBeVisible();
    await expect.soft(page.getByText("Dados da clínica", { exact: true })).toBeVisible();
    await expect.soft(page.getByText("Gestão de usuários")).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Trocar minha senha" })).toHaveCount(0);
    await expect.soft(accessDeniedTitle(page)).toHaveCount(0);
    await expect.soft(page.getByText(SETTINGS_SUBTITLE)).toBeVisible();
    await expect.poll(() => counts().settings).toBeGreaterThan(0);

    await nav.getByRole("button", { name: "Equipe", exact: true }).click();
    await expect(page).toHaveURL(/\/settings\?section=team$/);
    await expect(page.getByRole("cell", { name: "Owner E2E", exact: true })).toBeVisible();
    await expect
      .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
      .toHaveCount(0);
    await expect.poll(() => counts().users).toBeGreaterThan(0);

    await nav.getByRole("button", { name: "Segurança", exact: true }).click();
    await expect(page).toHaveURL(/\/settings\?section=security$/);
    await expect(page.getByRole("heading", { name: "Trocar minha senha" })).toBeVisible();
    await expect.soft(page.getByText("Sessões ativas", { exact: true })).toBeVisible();

    await nav.getByRole("button", { name: "Clínica", exact: true }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(
      page.getByRole("heading", { name: "Dias e horários de atendimento" }),
    ).toBeVisible();
  });

  test("sessão que o backend não reconhece termina no login em vez de liberar as seções", async ({
    page,
    context,
  }) => {
    // Sessão que ninguém reconhece, e um refresh token que o backend recusa: não há
    // como renovar, então o desfecho é o login com a sessão encerrada. O que não pode
    // é o papel desconhecido valer como privilegiado e a tela abrir.
    await context.addCookies([
      { name: "access_token", value: "e2e.fantasma", domain: "localhost", path: "/" },
      {
        name: "refresh_token",
        value: "e2e.refresh.fantasma",
        domain: "localhost",
        path: "/",
      },
    ]);
    const counts = await countGatedRequests(page);
    await page.goto("/settings");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Configurações" })).toHaveCount(0);
    await expect.soft(page.getByText("Gestão de usuários")).toHaveCount(0);
    await expect.soft(page.getByRole("cell", { name: "Owner E2E", exact: true })).toHaveCount(0);

    expect.soft(counts().settings).toBe(0);
    expect.soft(counts().users).toBe(0);

    // A sessão foi encerrada, não só a tela trocada.
    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect.soft(names).not.toContain("access_token");
    expect(names).not.toContain("refresh_token");
  });

  test("cliente é levado ao portal e não chega na tela de configurações", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings");

    await expect(page).toHaveURL(/\/portal/);
    await expect(page.getByRole("heading", { name: "Olá!" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Configurações" })).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
      .toHaveCount(0);

    expect.soft(counts().settings).toBe(0);
    expect(counts().users).toBe(0);
  });

  test("perfil que não pôde ser lido avisa da falha, não acusa falta de permissão, e volta ao normal na recarga", async ({
    page,
    context,
  }) => {
    // O papel é de dono, mas o /me está fora do ar: a tela não sabe o que
    // liberar. Dizer "sem permissão" aqui seria mentir sobre o acesso da pessoa.
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings");

    await expect(readFailureTitle(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(accessDeniedTitle(page)).toHaveCount(0);

    await expect
      .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Salvar", exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Gestão de usuários")).toHaveCount(0);
    await expect.soft(page.getByRole("cell", { name: "Owner E2E", exact: true })).toHaveCount(0);

    expect.soft(counts().settings).toBe(0);
    expect(counts().users).toBe(0);

    // Oferecer recarregar só é honesto se a recarga com o perfil de volta liberar a
    // tela — e é o próprio botão do aviso que tem de fazer isso, não um F5 do teste.
    await switchAuth(context, { role: "owner" });
    // O clique é reenviado enquanto a tela não vem: recarregar depende do
    // JavaScript ligado ao botão, e um clique anterior à hidratação se perde.
    await expect(async () => {
      await page.getByRole("button", { name: "Recarregar", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: "Dias e horários de atendimento" }),
      ).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000 });

    await expect.soft(readFailureTitle(page)).toHaveCount(0);
    await expect
      .soft(page.getByRole("navigation", { name: "Seções das configurações" }))
      .toBeVisible();
    await expect.poll(() => counts().settings).toBeGreaterThan(0);
  });

  test("a troca de senha da recepcionista sai de /settings e termina no login, com a sessão apagada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    const sent: Record<string, unknown>[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!request.url().includes("/api/proxy/api/v1/auth/change-password")) return;
      sent.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
    });

    // O backend revoga o token da requisição que trocou a senha — depois deste
    // 200 nenhuma tela pode seguir usando a sessão antiga.
    await mockProxy(page, {
      "POST api/v1/auth/change-password": { body: { data: { message: "ok" } } },
    });
    await page.goto("/settings");

    await page.getByLabel("Senha atual", { exact: true }).fill("atualSenhA123#");
    await page.getByLabel("Nova senha", { exact: true }).fill("novaSenhA456#");
    await page.getByLabel("Confirmar nova senha", { exact: true }).fill("novaSenhA456#");
    await page.getByRole("button", { name: "Salvar nova senha", exact: true }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect.soft(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();

    expect(sent).toEqual([
      {
        current_password: "atualSenhA123#",
        password: "novaSenhA456#",
        password_confirmation: "novaSenhA456#",
      },
    ]);

    const names = (await context.cookies()).map((cookie) => cookie.name);
    expect.soft(names).not.toContain("access_token");
    expect(names).not.toContain("refresh_token");
  });

  test("administrador tem o mesmo acesso do dono", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const counts = await countGatedRequests(page);
    await page.goto("/settings?section=team");

    await expect(page.getByText("Gestão de usuários")).toBeVisible();
    await expect
      .soft(page.getByRole("navigation", { name: "Seções das configurações" }).getByRole("button"))
      .toHaveCount(4);
    await expect.soft(accessDeniedTitle(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Clínica", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Dias e horários de atendimento" }),
    ).toBeVisible();

    await expect.poll(() => counts().settings).toBeGreaterThan(0);
    await expect.poll(() => counts().users).toBeGreaterThan(0);
  });
});
