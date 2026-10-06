import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { IDS, RECORD_ADDENDUM, type Role } from "./stub/fixtures";

const CLINIC_SUBTITLE = "Cadastre, busque e gerencie os pacientes da clínica";
const ATTENDED_SUBTITLE = "Busque os pacientes que você já atendeu";
const DENIED_MESSAGE = "Seu perfil não tem acesso aos pacientes da clínica.";

const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const DRAFT_RECORDS_URL = `${RECORDS_URL}?appointment=${IDS.appointmentDraft}`;

const EMPTY_LIST = {
  data: [],
  meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
};

type Access = { role: Role; permissions?: readonly string[] };

const sidebarLink = (page: Page, label: string): Locator =>
  page.getByRole("complementary").getByRole("link", { name: label, exact: true });

const patientRow = (page: Page, name: string): Locator =>
  page.getByRole("table", { name: "Pacientes" }).getByText(name, { exact: true });

const emptyState = (page: Page, title: string): Locator =>
  page.getByRole("heading", { name: title }).locator("..");

test.describe("lista de pacientes por permissão", () => {
  const LIST_BY_ACCESS: { who: string; access: Access; wholeClinic: boolean; creates: boolean }[] = [
    { who: "owner", access: { role: "owner" }, wholeClinic: true, creates: true },
    { who: "admin", access: { role: "admin" }, wholeClinic: true, creates: true },
    { who: "recepção", access: { role: "receptionist" }, wholeClinic: true, creates: true },
    { who: "profissional", access: { role: "professional" }, wholeClinic: false, creates: false },
    {
      who: "profissional com acesso total ao prontuário",
      access: {
        role: "professional",
        permissions: ["medical-records.view", "medical-records.full-access"],
      },
      wholeClinic: true,
      creates: false,
    },
  ];

  test("pelo menu, quem vê pacientes ou tem acesso total chega à clínica inteira e o profissional só aos que atendeu, e só quem cadastra vê Novo paciente", async ({
    page,
    context,
  }) => {
    for (const { who, access, wholeClinic, creates } of LIST_BY_ACCESS) {
      await switchAuth(context, access);
      await page.goto("/dashboard");
      await sidebarLink(page, "Pacientes").click();

      await expect(page).toHaveURL(/\/patients$/, { timeout: 15_000 });
      await expect(patientRow(page, "Paciente E2E"), who).toBeVisible();
      await expect
        .soft(patientRow(page, "Paciente Inativo E2E"), who)
        .toHaveCount(wholeClinic ? 1 : 0);
      await expect
        .soft(page.getByText(wholeClinic ? CLINIC_SUBTITLE : ATTENDED_SUBTITLE, { exact: true }), who)
        .toBeVisible();
      await expect
        .soft(page.getByRole("button", { name: "Novo paciente" }), who)
        .toHaveCount(creates ? 1 : 0);
    }
  });

  test("a lista vazia não oferece cadastro sem patients.create, e no recorte do profissional explica quem aparece", async ({
    page,
    context,
  }) => {
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      (route) =>
        route.request().method() === "GET"
          ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(EMPTY_LIST) })
          : route.fallback(),
    );

    await switchAuth(context, { role: "professional" });
    await page.goto("/patients");

    const attended = emptyState(page, "Nenhum paciente atendido ainda");
    await expect(attended).toContainText("Aqui aparecem os pacientes que você já atendeu.");
    await expect.soft(attended.getByRole("button")).toHaveCount(0);

    await switchAuth(context, { role: "receptionist", permissions: ["patients.view"] });
    await page.goto("/patients");

    const clinic = emptyState(page, "Nenhum paciente encontrado");
    await expect(clinic).toContainText("O cadastro do paciente é o que liga agenda");
    await expect.soft(page.getByText(CLINIC_SUBTITLE, { exact: true })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Cadastrar paciente" })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Novo paciente" })).toHaveCount(0);
  });

  test("no recorte do profissional, a busca sem resultado cita o termo e oferece limpar, em vez de dizer que ninguém foi atendido", async ({
    page,
    context,
  }) => {
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      (route) =>
        route.request().method() === "GET"
          ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(EMPTY_LIST) })
          : route.fallback(),
    );

    await switchAuth(context, { role: "professional" });
    await page.goto("/patients");
    await expect(emptyState(page, "Nenhum paciente atendido ainda")).toBeVisible();

    await page.getByPlaceholder("Buscar por nome, CPF ou telefone...").fill("zezinho");

    const noResult = emptyState(page, "Nenhum paciente encontrado");
    await expect(noResult).toContainText("Nenhum paciente corresponde a “zezinho”.");
    await expect.soft(noResult.getByRole("button", { name: "Limpar busca" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Nenhum paciente atendido ainda" })).toHaveCount(0);
  });

  test("só com acesso total ao prontuário, sem ver pacientes nem prontuário, a lista e a ficha negam acesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional", permissions: ["medical-records.full-access"] });

    for (const url of ["/patients", PROFILE_URL]) {
      await page.goto(url);

      await expect(page.getByText("Sem permissão de acesso"), url).toBeVisible();
      await expect.soft(page.getByText(DENIED_MESSAGE), url).toBeVisible();
      await expect.soft(page.getByText("Paciente E2E", { exact: true }), url).toHaveCount(0);
    }
  });
});

test.describe("ficha do paciente por permissão", () => {
  const PROFILE_ACTIONS = {
    "patients.edit": (page: Page) => page.getByRole("button", { name: "Editar", exact: true }),
    "patients.delete": (page: Page) => page.getByRole("button", { name: "Inativar" }),
    "medical-records.view": (page: Page) => page.getByRole("link", { name: "Abrir prontuário" }),
    "analytics.view": (page: Page) => page.getByRole("link", { name: "Ver recomendações" }),
  } as const;

  test("cada ação da ficha aparece só com a sua permissão", async ({ page, context }) => {
    const grants = [null, ...Object.keys(PROFILE_ACTIONS)] as (keyof typeof PROFILE_ACTIONS | null)[];

    for (const grant of grants) {
      const permissions = grant ? ["patients.view", grant] : ["patients.view"];
      await switchAuth(context, { role: "professional", permissions });
      await page.goto(PROFILE_URL);

      await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
      for (const [key, action] of Object.entries(PROFILE_ACTIONS)) {
        await expect.soft(action(page), `${permissions.join(" + ")}: ${key}`).toHaveCount(key === grant ? 1 : 0);
      }
    }
  });
});

test.describe("prontuário por permissão", () => {
  const RECORD_CONTROLS = {
    "Prontuário": (page: Page) => page.getByRole("button", { name: "Prontuário", exact: true }),
    "Adicionar alerta": (page: Page) => page.getByRole("button", { name: "Adicionar alerta" }),
    "Editar alerta": (page: Page) => page.getByRole("button", { name: "Editar alerta: Lidocaína" }),
    "Remover alerta": (page: Page) => page.getByRole("button", { name: "Remover alerta: Lidocaína" }),
    LGPD: (page: Page) => page.getByRole("tab", { name: /^LGPD/ }),
  } as const;

  type Control = keyof typeof RECORD_CONTROLS;

  const CONTROLS_BY_GRANT: [grant: string | null, visible: Control[]][] = [
    [null, []],
    ["medical-records.create", ["Prontuário", "Adicionar alerta"]],
    ["medical-records.update", ["Prontuário", "Editar alerta", "Remover alerta"]],
    ["patients.edit", ["Adicionar alerta", "Editar alerta", "Remover alerta"]],
    ["privacy.manage", ["LGPD"]],
  ];

  test("o rascunho, os alertas e a aba LGPD seguem as permissões de escrita, de edição do paciente e de privacidade", async ({
    page,
    context,
  }) => {
    for (const [grant, visible] of CONTROLS_BY_GRANT) {
      const permissions = grant ? ["medical-records.view", grant] : ["medical-records.view"];
      await switchAuth(context, { role: "admin", permissions });
      await page.goto(DRAFT_RECORDS_URL);

      await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
      await expect(page.getByText("Lidocaína")).toBeVisible();
      for (const [name, control] of Object.entries(RECORD_CONTROLS)) {
        await expect
          .soft(control(page), `${permissions.join(" + ")}: ${name}`)
          .toHaveCount(visible.includes(name as Control) ? 1 : 0);
      }
    }
  });

  test("só com a edição do prontuário, o rascunho salva sem finalizar e a anotação existente se edita sem formulário de nova", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      permissions: ["medical-records.view", "medical-records.update"],
    });
    await page.goto(DRAFT_RECORDS_URL);

    await page.getByRole("button", { name: "Prontuário", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Prontuário da sessão" });
    await expect(drawer.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
    await expect.soft(drawer.getByRole("button", { name: "Finalizar" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("tab", { name: "Anotações clínicas" }).click();
    await expect(page.getByRole("button", { name: "Editar anotação" }).first()).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Nova anotação" })).toHaveCount(0);
  });

  test("só com a criação no prontuário, o rascunho existente abre em leitura, sem salvar nem finalizar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      permissions: ["medical-records.view", "medical-records.create"],
    });
    await page.goto(DRAFT_RECORDS_URL);

    await page.getByRole("button", { name: "Prontuário", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Prontuário da sessão" });
    await expect(drawer.getByLabel("Evolução clínica *")).toBeDisabled();
    await expect.soft(drawer.getByRole("button", { name: "Salvar alterações" })).toHaveCount(0);
    await expect.soft(drawer.getByRole("button", { name: "Finalizar" })).toHaveCount(0);
  });

  test("sem a criação no prontuário, o finalizado mostra os adendos existentes sem campo nem botão para adicionar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      permissions: ["medical-records.view", "medical-records.update"],
    });
    await page.goto(`${RECORDS_URL}?appointment=${IDS.appointment}`);

    await page.getByRole("button", { name: "Prontuário", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Prontuário da sessão" });
    await expect(drawer.getByText("Adendos", { exact: true })).toBeVisible();
    await expect(drawer.getByText(RECORD_ADDENDUM.notes)).toBeVisible();
    await expect.soft(drawer.getByRole("textbox", { name: "Adendos" })).toHaveCount(0);
    await expect.soft(drawer.getByRole("button", { name: "Adicionar adendo" })).toHaveCount(0);
  });

  test("só com a leitura do prontuário, anotações, documentos e fotos ficam sem escrita", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", permissions: ["medical-records.view"] });
    await page.goto(RECORDS_URL);

    await page.getByRole("tab", { name: "Anotações clínicas" }).click();
    await expect(page.getByText("Evitar ácidos até a próxima avaliação.")).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Nova anotação" })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Editar anotação" })).toHaveCount(0);

    await page.getByRole("tab", { name: "Documentos" }).click();
    await expect(page.getByRole("link", { name: "Abrir Hemograma de julho" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Enviar documento" })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: /^Excluir / })).toHaveCount(0);

    await page.getByRole("tab", { name: "Antes & depois" }).click();
    await expect(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: /^Adicionar fotos em / })).toHaveCount(0);
  });
});
