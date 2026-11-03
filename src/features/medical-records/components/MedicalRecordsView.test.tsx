import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { MedicalRecordsView } from "./MedicalRecordsView";

const PROFESSIONAL_PERMISSIONS = [
  "appointments.view-own",
  "medical-records.view",
  "medical-records.create",
  "medical-records.update",
  "patients.view",
];

const patient = {
  id: "c1",
  full_name: "Ana Lima",
  cpf: null,
  phone: null,
  email: null,
  birth_date: null,
  age: null,
  gender: null,
  notes: null,
  guardian_name: null,
  guardian_cpf: null,
  is_active: true,
  is_vip: false,
  created_at: "2026-01-10T12:00:00Z",
  updated_at: "2026-01-10T12:00:00Z",
};

const summary = {
  completed_sessions: 2,
  first_visit: null,
  last_visit: null,
  next_appointment: null,
  total_investment: 480,
};

const completedBotox = {
  id: "a1",
  status: "completed",
  starts_at: "2026-10-01T13:00:00Z",
  ends_at: "2026-10-01T14:00:00Z",
  price: "150.00",
  procedure: { id: "pr1", name: "Botox" },
  professional: { id: "p1", name: "Bruna" },
};

function servePatientRecord() {
  mockFetch([
    { path: "/api/v1/clients/c1/summary", body: { data: summary } },
    {
      path: "/api/v1/clients/c1/appointments",
      body: { data: [completedBotox], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 } },
    },
    { path: "/api/v1/clients/c1/", status: 404, body: {} },
    { path: "/api/v1/clients/c1", body: { data: patient } },
  ]);
}

function serveRecordWithCounters() {
  mockFetch([
    { path: "/api/v1/clients/c1/summary", body: { data: summary } },
    { path: "/api/v1/clients/c1/timeline", body: { data: [], meta: { current_page: 1, last_page: 1, total: 7 } } },
    { path: "/api/v1/privacy/requests/clients/c1", body: { data: [{ id: "r1" }, { id: "r2" }] } },
    { path: "/api/v1/clients/c1/", status: 404, body: {} },
    { path: "/api/v1/clients/c1", body: { data: patient } },
  ]);
}

const OWNER_PERMISSIONS = [...PROFESSIONAL_PERMISSIONS, "financial.view-reports", "privacy.manage"];

describe("seletor de seção do prontuário", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.setPointerCapture ??= () => {};
    Element.prototype.releasePointerCapture ??= () => {};
    Element.prototype.scrollIntoView ??= () => {};
  });

  it.each([
    ["com preço e privacidade", OWNER_PERMISSIONS, ["Histórico7", "Anotações clínicas", "Antes & depois", "Documentos", "Financeiro", "LGPD2"]],
    ["sem ver preço", [...PROFESSIONAL_PERMISSIONS, "privacy.manage"], ["Histórico7", "Anotações clínicas", "Antes & depois", "Documentos", "LGPD2"]],
    ["sem gerenciar privacidade", [...PROFESSIONAL_PERMISSIONS, "financial.view-reports"], ["Histórico7", "Anotações clínicas", "Antes & depois", "Documentos", "Financeiro"]],
  ])("%s, lista só as seções do papel, com os contadores do histórico e das solicitações", async (_role, permissions, expected) => {
    serveRecordWithCounters();
    const user = userEvent.setup();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, { permissions });
    await screen.findByRole("tab", { name: /^Histórico\s*7$/ });
    if (expected.includes("LGPD2")) await screen.findByRole("tab", { name: /^LGPD\s*2$/ });

    await user.click(screen.getByRole("combobox", { name: "Seção do prontuário" }));

    expect((await screen.findAllByRole("option")).map((option) => option.textContent)).toEqual(expected);
  });

  it("escolher a seção no seletor troca o painel e a aba, e trocar pela aba atualiza o seletor", async () => {
    serveRecordWithCounters();
    const user = userEvent.setup();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, { permissions: OWNER_PERMISSIONS });
    const selector = await screen.findByRole("combobox", { name: "Seção do prontuário" });

    await user.click(selector);
    await user.click(await screen.findByRole("option", { name: "Documentos" }));

    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Documentos");
    expect(screen.getByRole("tab", { name: "Documentos" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Antes & depois" }));

    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Antes & depois");
    expect(selector).toHaveTextContent("Antes & depois");
  });
});

describe("prontuário sem permissão de acesso", () => {
  const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

  it("um 403 na busca do paciente mostra o acesso negado ao prontuário, sem Tentar novamente", async () => {
    mockFetch([
      { path: "/api/v1/clients/c1/summary", body: { data: summary } },
      { path: "/api/v1/clients/c1/", status: 404, body: {} },
      { path: "/api/v1/clients/c1", status: 403, body: FORBIDDEN_BODY },
    ]);

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, { permissions: PROFESSIONAL_PERMISSIONS });

    expect(
      await screen.findByText(
        "Seu perfil não tem acesso ao prontuário dos pacientes. Fale com um administrador da clínica se precisar dele.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
  });

  it("um 403 no resumo troca as métricas pelo acesso negado e mantém o prontuário do paciente", async () => {
    mockFetch([
      { path: "/api/v1/clients/c1/summary", status: 403, body: FORBIDDEN_BODY },
      { path: "/api/v1/clients/c1/", status: 404, body: {} },
      { path: "/api/v1/clients/c1", body: { data: patient } },
    ]);

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, { permissions: PROFESSIONAL_PERMISSIONS });

    expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Histórico/ })).toBeInTheDocument();
    expect(screen.queryByText("Sessões totais")).not.toBeInTheDocument();
  });
});

describe("MedicalRecordsView", () => {
  it("não mostra a aba Financeiro nem o investimento total a quem não vê preço", async () => {
    servePatientRecord();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, {
      permissions: PROFESSIONAL_PERMISSIONS,
    });

    expect(await screen.findByText("Sessões totais")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Documentos" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Financeiro" })).not.toBeInTheDocument();
    expect(screen.queryByText("Investimento total")).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it.each(["financial.view-reports", "appointments.view-all"])(
    "mostra o investimento total e a aba Financeiro com o valor da sessão a quem tem %s",
    async (permission) => {
      servePatientRecord();

      renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, {
        permissions: [...PROFESSIONAL_PERMISSIONS, permission],
      });

      expect(await screen.findByText("Investimento total")).toBeInTheDocument();
      expect(screen.getByText(/R\$\s480,00/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("tab", { name: "Financeiro" }));

      expect(await screen.findByText(/R\$\s150,00/)).toBeInTheDocument();
    },
  );

  it("não mostra a aba LGPD nem busca as solicitações de quem não gerencia privacidade", async () => {
    servePatientRecord();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, {
      permissions: PROFESSIONAL_PERMISSIONS,
    });

    expect(await screen.findByText("Sessões totais")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /LGPD/ })).not.toBeInTheDocument();
    expect(
      jest.mocked(globalThis.fetch).mock.calls.some(([url]) => String(url).includes("/privacy/requests")),
    ).toBe(false);
  });

  it("dá a quem gerencia privacidade a aba LGPD com o registro de solicitação do paciente", async () => {
    servePatientRecord();
    const user = userEvent.setup();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="" />, {
      permissions: [...PROFESSIONAL_PERMISSIONS, "privacy.manage"],
    });

    await user.click(await screen.findByRole("tab", { name: /LGPD/ }));

    expect(
      await screen.findByRole("button", { name: "Registrar solicitação do paciente" }),
    ).toBeInTheDocument();
  });

  it("com o atendimento na página, quem só vê prontuário abre a tela de atendimento pelo Prontuário, sem buscar o registro da sessão", async () => {
    servePatientRecord();

    renderWithProviders(<MedicalRecordsView patientId="c1" appointmentId="a1" />, {
      permissions: ["patients.view", "medical-records.view"],
    });

    expect(await screen.findByRole("link", { name: "Prontuário" })).toHaveAttribute("href", "/appointments/a1/session");
    expect(screen.queryByRole("button", { name: "Prontuário" })).not.toBeInTheDocument();
    expect(
      jest.mocked(globalThis.fetch).mock.calls.some(([url]) => String(url).includes("appointment_id=")),
    ).toBe(false);
  });
});
