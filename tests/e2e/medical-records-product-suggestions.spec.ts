import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { exactText } from "./fixtures/text";
import { IDS } from "./stub/fixtures";

// Sugestões de produto no formulário do prontuário: o campo "Produtos
// aplicados" oferece os produtos já usados em sessões anteriores do mesmo
// paciente, sem restringir a entrada à lista.

const FRESH_APPOINTMENT = IDS.appointmentInProgress;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;

type TimelineFixture = {
  id: string;
  appointment_id: string;
  date: string;
  procedure_name: string;
  professional_name: string;
  notes_summary: string;
  notes: string;
  skin_observations: string[];
  applied_products?: string[] | null;
  status: "draft" | "finalized";
  photos: never[];
  addenda: never[];
};

type EntryInput = {
  date: string;
  products?: string[] | null;
  appointmentId?: string;
  status?: "draft" | "finalized";
  procedure?: string;
  omitProducts?: boolean;
};

let entrySeq = 0;

function makeEntry(input: EntryInput): TimelineFixture {
  entrySeq += 1;
  const suffix = String(entrySeq).padStart(2, "0");
  const entry: TimelineFixture = {
    id: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeee${suffix}`,
    appointment_id: input.appointmentId ?? `ffffffff-ffff-4fff-8fff-ffffffffff${suffix}`,
    // `date` chega do backend como datetime ISO em UTC; 17:00Z é 14:00 em
    // America/Sao_Paulo, então o dia local do atendimento é o dia informado.
    date: `${input.date}T17:00:00.000000Z`,
    procedure_name: input.procedure ?? "Sessão anterior",
    professional_name: "Dra. E2E",
    notes_summary: "Resumo da sessão.",
    notes: "Evolução registrada na sessão anterior.",
    skin_observations: [],
    applied_products: input.products ?? [],
    status: input.status ?? "finalized",
    photos: [],
    addenda: [],
  };
  if (input.omitProducts) delete entry.applied_products;
  return entry;
}

/** Serve a linha do tempo do paciente com as entradas informadas. */
async function stubTimeline(page: Page, entries: TimelineFixture[]): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: entries,
          meta: {
            current_page: 1,
            last_page: 1,
            per_page: 20,
            total: entries.length,
          },
        }),
      });
    },
  );
}

function recordsUrl(appointment: string): string {
  return `/patients/${IDS.client}/records?appointment=${appointment}`;
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog");
}

function productField(page: Page): Locator {
  return dialog(page).getByLabel("Produtos aplicados");
}

function suggestionList(page: Page): Locator {
  return dialog(page).getByRole("listbox");
}

function suggestions(page: Page): Locator {
  return dialog(page).getByRole("option");
}

function suggestion(page: Page, name: string): Locator {
  return dialog(page).getByRole("option", { name, exact: true });
}

/**
 * Chip do produto já adicionado: o `span` da lista de chips. Ancorar no
 * elemento distingue o chip do `li` de mesmo texto na lista de sugestões.
 */
function productChip(page: Page, name: string): Locator {
  return dialog(page).locator("span").filter({ hasText: exactText(name) });
}

function addProductButton(page: Page): Locator {
  return dialog(page).getByRole("button", { name: "Adicionar produto" });
}

function removeProductButton(page: Page, name: string): Locator {
  return dialog(page).getByRole("button", { name: `Remover ${name}`, exact: true });
}

/** Abre a tela do atendimento e espera o histórico carregado. */
async function gotoRecords(page: Page, appointment: string, entryCount: number): Promise<void> {
  await page.goto(recordsUrl(appointment));
  await expect(
    page.getByRole("tab", { name: new RegExp(`Histórico\\s*${entryCount}`) }),
  ).toBeVisible();
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(dialog(page)).toBeVisible();
}

/** Cenário padrão: três sessões anteriores com produtos, atendimento atual sem prontuário. */
const HISTORY = [
  makeEntry({ date: "2026-07-20", products: ["Ácido hialurônico", "Vitamina C"] }),
  makeEntry({ date: "2026-07-10", products: ["Protetor solar"] }),
  makeEntry({ date: "2026-06-05", products: ["vitamina c", "Niacinamida"] }),
];

async function openFreshDrawerWithHistory(page: Page): Promise<void> {
  await stubTimeline(page, HISTORY);
  await gotoRecords(page, FRESH_APPOINTMENT, HISTORY.length);
  await openDrawer(page);
}

// ---------------------------------------------------------------------------
// Origem das sugestões (histórico do paciente)
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — sugestões do histórico", () => {
  test("digitar no campo mostra os produtos usados em sessões anteriores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");

    await expect(suggestion(page, "Vitamina C")).toBeVisible();
  });

  test("digitar parte do nome descarta as sugestões que não correspondem", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("prot");

    await expect(suggestions(page)).toHaveCount(1);
    await expect(suggestion(page, "Protetor solar")).toBeVisible();
  });

  test("busca sem acento encontra o produto acentuado", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("acido");

    await expect(suggestion(page, "Ácido hialurônico")).toBeVisible();
  });

  test("termo sem correspondência não abre lista alguma", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("zzz");

    await expect(suggestionList(page)).toHaveCount(0);
    await expect(suggestions(page)).toHaveCount(0);
  });

  test("sugestões são as sessões anteriores, sem repetir produto em outra caixa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).click();

    // "vitamina c" da sessão de junho repete "Vitamina C" de julho.
    await expect(suggestions(page)).toHaveCount(4);
  });

  test("repetição ignorando caixa preserva a grafia da sessão mais recente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [
      makeEntry({ date: "2026-07-20", products: ["Vitamina C"] }),
      makeEntry({ date: "2026-06-05", products: ["vitamina c"] }),
    ]);
    await gotoRecords(page, FRESH_APPOINTMENT, 2);
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveCount(1);
    await expect(suggestion(page, "Vitamina C")).toBeVisible();
    await expect(suggestion(page, "vitamina c")).toHaveCount(0);
  });

  test("sugestões vão da sessão mais recente para a mais antiga", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [
      makeEntry({ date: "2026-05-02", products: ["Produto Antigo"] }),
      makeEntry({ date: "2026-07-20", products: ["Produto Recente"] }),
      makeEntry({ date: "2026-06-10", products: ["Produto Intermediário"] }),
    ]);
    await gotoRecords(page, FRESH_APPOINTMENT, 3);
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveText([
      "Produto Recente",
      "Produto Intermediário",
      "Produto Antigo",
    ]);
  });

  test("histórico longo oferece no máximo dez sugestões, as mais recentes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // 12 sessões, uma por produto: dia 01 é a mais antiga, dia 12 a mais recente.
    const entries = Array.from({ length: 12 }, (_, index) =>
      makeEntry({
        date: `2026-07-${String(index + 1).padStart(2, "0")}`,
        products: [`Produto ${String(index + 1).padStart(2, "0")}`],
      }),
    );
    await stubTimeline(page, entries);
    await gotoRecords(page, FRESH_APPOINTMENT, 12);
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveCount(10);
    await expect(suggestion(page, "Produto 12")).toBeVisible();
    await expect(suggestion(page, "Produto 03")).toBeVisible();
    await expect(suggestion(page, "Produto 02")).toHaveCount(0);
    await expect(suggestion(page, "Produto 01")).toHaveCount(0);
  });

  test("sessões sem produtos registrados não geram sugestão em branco", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [
      makeEntry({ date: "2026-07-20", products: [] }),
      makeEntry({ date: "2026-07-10", omitProducts: true }),
      makeEntry({ date: "2026-06-05", products: ["Niacinamida"] }),
    ]);
    await gotoRecords(page, FRESH_APPOINTMENT, 3);
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveCount(1);
    await expect(suggestion(page, "Niacinamida")).toBeVisible();
  });

  test("produto do próprio atendimento não é sugerido para ele mesmo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [
      makeEntry({
        date: "2026-07-15",
        appointmentId: IDS.appointmentDraft,
        status: "draft",
        products: ["Produto Da Sessão Atual"],
      }),
      makeEntry({ date: "2026-06-05", products: ["Produto De Outra Sessão"] }),
    ]);
    await gotoRecords(page, IDS.appointmentDraft, 2);
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveCount(1);
    await expect(suggestion(page, "Produto De Outra Sessão")).toBeVisible();
    await expect(suggestion(page, "Produto Da Sessão Atual")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Escolher uma sugestão preenche o campo (não adiciona sozinho)
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — escolher uma sugestão", () => {
  test("clicar na sugestão preenche o campo com o produto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await suggestion(page, "Vitamina C").click();

    await expect(productField(page)).toHaveValue("Vitamina C");
  });

  test("clicar na sugestão fecha a lista", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await suggestion(page, "Vitamina C").click();

    await expect(suggestionList(page)).toHaveCount(0);
  });

  test("clicar na sugestão não adiciona o produto sozinho", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await suggestion(page, "Vitamina C").click();
    await expect(suggestionList(page)).toHaveCount(0);

    // Sem a lista aberta, o texto só apareceria se tivesse virado chip.
    await expect(productChip(page, "Vitamina C")).toHaveCount(0);
  });

  test("produto escolhido pela sugestão não é enviado sem a confirmação do usuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await openFreshDrawerWithHistory(page);

    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão com produto sugerido.");
    await productField(page).pressSequentially("vit");
    await suggestion(page, "Vitamina C").click();
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect(payloads).toHaveLength(1);
    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([]);
  });

  test("confirmar com Enter depois de escolher a sugestão adiciona o produto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await suggestion(page, "Vitamina C").click();
    await productField(page).press("Enter");
    await expect(productField(page)).toHaveValue("");

    await expect(productChip(page, "Vitamina C")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Navegação por teclado
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — teclado nas sugestões", () => {
  test("seta para baixo destaca a primeira sugestão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).click();
    await productField(page).press("ArrowDown");

    await expect(suggestions(page).nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(suggestions(page).nth(1)).toHaveAttribute("aria-selected", "false");
  });

  test("seta para cima sem destaque salta para a última sugestão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).click();
    await productField(page).press("ArrowUp");

    await expect(suggestions(page).last()).toHaveAttribute("aria-selected", "true");
  });

  test("seta para baixo na última sugestão volta para a primeira", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).click();
    await productField(page).press("ArrowUp");
    await expect(suggestions(page).last()).toHaveAttribute("aria-selected", "true");

    await productField(page).press("ArrowDown");

    await expect(suggestions(page).nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(suggestions(page).last()).toHaveAttribute("aria-selected", "false");
  });

  test("Enter na sugestão destacada preenche o campo com ela", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await productField(page).press("ArrowDown");
    await productField(page).press("Enter");

    await expect(productField(page)).toHaveValue("Vitamina C");
    await expect(productChip(page, "Vitamina C")).toHaveCount(0);
  });

  test("Enter sem sugestão destacada adiciona o texto digitado", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).pressSequentially("vit");
    await expect(suggestion(page, "Vitamina C")).toBeVisible();
    await productField(page).press("Enter");
    await expect(productField(page)).toHaveValue("");

    await expect(productChip(page, "vit")).toBeVisible();
    await expect(productChip(page, "Vitamina C")).toHaveCount(0);
  });

  test("lista que encolhe enquanto está aberta não guarda destaque inexistente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [
      makeEntry({ date: "2026-07-20", products: ["Vitamina C"] }),
      makeEntry({ date: "2026-07-10", products: ["Vitamina E"] }),
      makeEntry({ date: "2026-06-05", products: ["Vitamina K"] }),
    ]);
    await gotoRecords(page, FRESH_APPOINTMENT, 3);
    await openDrawer(page);

    await productField(page).pressSequentially("vitamina");
    await expect(suggestions(page)).toHaveCount(3);
    await productField(page).press("ArrowDown");
    await productField(page).press("ArrowDown");
    await productField(page).press("ArrowDown");
    await expect(suggestion(page, "Vitamina K")).toHaveAttribute("aria-selected", "true");

    // O termo passa a casar com uma única sugestão: o índice antigo some.
    await productField(page).pressSequentially(" c");
    await expect(suggestions(page)).toHaveCount(1);

    await expect(suggestions(page).first()).toHaveAttribute("aria-selected", "false");
    await productField(page).press("Enter");

    await expect(productChip(page, "vitamina c")).toBeVisible();
    await expect(productChip(page, "Vitamina K")).toHaveCount(0);
  });

  test("sair do campo fecha a lista e descarta o destaque; voltar reabre", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).click();
    await productField(page).press("ArrowDown");
    await expect(suggestions(page).nth(0)).toHaveAttribute("aria-selected", "true");

    await dialog(page).getByLabel("Evolução clínica *").click();
    await expect(suggestionList(page)).toHaveCount(0);

    await productField(page).click();

    await expect(suggestionList(page)).toBeVisible();
    await expect(suggestions(page).nth(0)).toHaveAttribute("aria-selected", "false");
  });
});

// ---------------------------------------------------------------------------
// Entrada livre continua valendo
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — entrada livre", () => {
  test("produto fora das sugestões é adicionado com Enter", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill("Protetor solar FPS 50");
    await productField(page).press("Enter");

    await expect(productChip(page, "Protetor solar FPS 50")).toBeVisible();
  });

  test("produto fora das sugestões é adicionado pelo botão de adicionar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill("Máscara de argila verde");
    await addProductButton(page).click();

    await expect(productChip(page, "Máscara de argila verde")).toBeVisible();
  });

  test("produto fora das sugestões chega íntegro ao servidor", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await openFreshDrawerWithHistory(page);

    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão com produto novo.");
    await productField(page).fill("Protetor solar FPS 50");
    await productField(page).press("Enter");
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([
      "Protetor solar FPS 50",
    ]);
  });

  test("paciente sem sessões anteriores não mostra lista de sugestões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, []);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await openDrawer(page);

    await productField(page).click();
    await productField(page).pressSequentially("Vit");

    await expect(suggestionList(page)).toHaveCount(0);
  });

  test("paciente sem sessões anteriores segue adicionando produto por digitação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, []);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await openDrawer(page);

    await productField(page).fill("Vitamina C");
    await productField(page).press("Enter");

    await expect(productChip(page, "Vitamina C")).toBeVisible();
  });

  test("sugestão sem acento não impede registrar a grafia acentuada como produto distinto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [makeEntry({ date: "2026-07-20", products: ["Ácido mandélico"] })]);
    await gotoRecords(page, FRESH_APPOINTMENT, 1);
    await openDrawer(page);

    // A busca ignora acento, mas o produto gravado preserva o que foi digitado.
    await productField(page).pressSequentially("acido");
    await expect(suggestion(page, "Ácido mandélico")).toBeVisible();
    await productField(page).press("Enter");

    await expect(productChip(page, "acido")).toBeVisible();
    await expect(productChip(page, "Ácido mandélico")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Remover um produto já adicionado
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — remover da lista", () => {
  const ADDED = ["Vitamina C", "Niacinamida", "Protetor solar"];

  async function addProducts(page: Page): Promise<void> {
    for (const product of ADDED) {
      await productField(page).fill(product);
      await productField(page).press("Enter");
    }
  }

  test("cada produto adicionado ganha um botão de remoção com o próprio nome", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await addProducts(page);

    for (const product of ADDED) {
      await expect(removeProductButton(page, product)).toBeVisible();
    }
  });

  test("remover pelo rótulo tira da lista apenas o produto escolhido", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);
    await addProducts(page);

    await removeProductButton(page, "Niacinamida").click();

    await expect(productChip(page, "Niacinamida")).toHaveCount(0);
    await expect(productChip(page, "Vitamina C")).toBeVisible();
    await expect(productChip(page, "Protetor solar")).toBeVisible();
  });

  test("remover funciona logo depois de adicionar um produto que estava nas sugestões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill("Vitamina C");
    await productField(page).press("Enter");
    await expect(suggestionList(page)).toHaveCount(0);
    await removeProductButton(page, "Vitamina C").click();

    await expect(productChip(page, "Vitamina C")).toHaveCount(0);
    // Se a lista tivesse coberto o chip, o clique viraria escolha de sugestão.
    await expect(productField(page)).toHaveValue("");
  });

  test("remover funciona logo depois de adicionar um produto fora das sugestões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    // "Protetor solar" está no histórico; o nome digitado não casa com nenhuma sugestão.
    await productField(page).fill("Protetor solar FPS 50");
    await productField(page).press("Enter");
    await expect(suggestionList(page)).toHaveCount(0);
    await removeProductButton(page, "Protetor solar FPS 50").click();

    await expect(productChip(page, "Protetor solar FPS 50")).toHaveCount(0);
    await expect(productField(page)).toHaveValue("");
  });

  test("chip de observação e remoção de produto são alcançados pelo teclado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);
    await addProducts(page);

    // Focar o campo abre a lista; Tab deve fechá-la e seguir a ordem de tabulação.
    await productField(page).focus();
    await productField(page).press("Tab");
    await expect(addProductButton(page)).toBeFocused();

    await addProductButton(page).press("Tab");
    await expect(removeProductButton(page, ADDED[0])).toBeFocused();

    await productField(page).focus();
    await productField(page).press("Shift+Tab");
    await expect(
      dialog(page).getByRole("button", { name: "Sem alterações", exact: true }),
    ).toBeFocused();
  });

  test("produto removido não chega ao servidor no salvamento", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await openFreshDrawerWithHistory(page);
    await addProducts(page);

    await removeProductButton(page, "Vitamina C").click();
    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão com a lista revisada.");
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([
      "Niacinamida",
      "Protetor solar",
    ]);
  });
});

// ---------------------------------------------------------------------------
// Limite de tamanho do nome do produto (255, espelha o backend)
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — limite de tamanho do produto", () => {
  const MAX_LENGTH = 255;
  const AT_LIMIT = "P".repeat(MAX_LENGTH);
  const OVER_LIMIT = "P".repeat(MAX_LENGTH + 1);
  const LIMIT_MESSAGE = "O nome do produto deve ter no máximo 255 caracteres.";

  test("nome acima do limite não vira chip e explica o motivo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill(OVER_LIMIT);
    await productField(page).press("Enter");

    await expect(page.getByText(LIMIT_MESSAGE)).toBeVisible();
    await expect(productChip(page, OVER_LIMIT)).toHaveCount(0);
  });

  test("nome acima do limite continua no campo para ser corrigido", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill(OVER_LIMIT);
    await productField(page).press("Enter");
    await expect(page.getByText(LIMIT_MESSAGE)).toBeVisible();

    await expect(productField(page)).toHaveValue(OVER_LIMIT);
  });

  test("nome exatamente no limite é aceito como produto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    await productField(page).fill(AT_LIMIT);
    await productField(page).press("Enter");

    await expect(productChip(page, AT_LIMIT)).toBeVisible();
    await expect(page.getByText(LIMIT_MESSAGE)).toHaveCount(0);
    await expect(productField(page)).toHaveValue("");
  });

  test("nome acima do limite recusado não trava o salvamento do prontuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await openFreshDrawerWithHistory(page);

    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão sem o produto recusado.");
    await productField(page).fill(OVER_LIMIT);
    await productField(page).press("Enter");
    await expect(page.getByText(LIMIT_MESSAGE)).toBeVisible();
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();

    await expect(page.getByText("Prontuário salvo.")).toBeVisible();
    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Prontuário finalizado e acessibilidade do campo
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — prontuário finalizado", () => {
  async function openFinalizedWithHistory(page: Page): Promise<void> {
    await stubTimeline(page, [
      makeEntry({
        date: "2026-07-20",
        appointmentId: IDS.appointment,
        products: ["Ácido salicílico"],
      }),
      makeEntry({ date: "2026-06-05", products: ["Vitamina C"] }),
    ]);
    await gotoRecords(page, IDS.appointment, 2);
    await openDrawer(page);
    await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();
  }

  test("campo de produtos do prontuário finalizado fica desabilitado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedWithHistory(page);

    await expect(productField(page)).toBeDisabled();
  });

  test("prontuário finalizado não abre sugestões ao clicar no campo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedWithHistory(page);

    await productField(page).click({ force: true });

    await expect(suggestionList(page)).toHaveCount(0);
    await expect(suggestions(page)).toHaveCount(0);
  });

  test("prontuário finalizado não oferece remover o produto registrado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedWithHistory(page);

    await expect(productChip(page, "Ácido salicílico")).toBeVisible();
    await expect(removeProductButton(page, "Ácido salicílico")).toHaveCount(0);
  });
});

test.describe("produtos aplicados — acessibilidade e rede", () => {
  test("campo é alcançado pelo rótulo Produtos aplicados e é um campo de formulário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFreshDrawerWithHistory(page);

    const field = productField(page);
    await expect(field).toBeEditable();
    expect(await field.evaluate((node) => node.tagName)).toBe("INPUT");
  });

  test("digitar no campo não dispara requisição: as sugestões já estão em memória", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const proxyCalls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/proxy/")) proxyCalls.push(`${request.method()} ${pathname}`);
    });

    await stubTimeline(page, HISTORY);
    await gotoRecords(page, FRESH_APPOINTMENT, HISTORY.length);
    await page.waitForLoadState("networkidle");
    // Garante que o contador enxerga o tráfego do BFF (o histórico já passou por ele).
    expect(proxyCalls).toContain(`GET ${TIMELINE_URL_PATH}`);

    // Abrir o formulário busca o vocabulário da clínica uma vez; daí em diante
    // o filtro é local. A espera é registrada ANTES do clique: a resposta pode
    // chegar enquanto o drawer abre, e um `waitForResponse` posterior perderia
    // o evento e esperaria até o timeout.
    const vocabulary = page.waitForResponse((response) =>
      new URL(response.url()).pathname.endsWith("/api/v1/clinical/applied-products"),
    );
    await openDrawer(page);
    await vocabulary;
    const before = [...proxyCalls];

    // A espera é pelo próprio evento de rede: resolve assim que qualquer chamada
    // nova ao BFF aparecer — inclusive uma disparada com atraso por debounce —
    // e só devolve `null` se nenhuma acontecer na janela.
    const extraCall = page
      .waitForRequest((request) => new URL(request.url()).pathname.startsWith("/api/proxy/"), {
        timeout: 2_000,
      })
      .then((request) => new URL(request.url()).pathname)
      .catch(() => null);

    await productField(page).pressSequentially("vit");
    await expect(suggestion(page, "Vitamina C")).toBeVisible();

    expect(await extraCall).toBeNull();
    expect(proxyCalls).toEqual(before);
  });
});
