import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SetupTourProvider } from "@/features/setup-tour/components/SetupTourProvider";
import type { CurrentUser } from "@/shared/lib/get-current-user";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import SettingsPage from "./page";

const requireSession = jest.fn();
jest.mock("../../../shared/lib/require-session", () => ({
  requireSession: () => requireSession(),
}));

const router = { replace: jest.fn(), refresh: jest.fn(), push: jest.fn() };
let mockQuery = "section=subscription";
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(mockQuery),
}));

function signedIn(billing: ClinicBilling, permissions: string[] = []) {
  const user: CurrentUser = {
    id: "u1",
    name: "Ana",
    email: "ana@clinica.com",
    roles: [],
    permissions,
    usesCommission: false,
    onboardingCompleted: true,
    onboardingStep: "completed",
    clinicDocument: null,
    clinicTimezone: "America/Sao_Paulo",
    setupTourCompletedAt: null,
    access: {
      status: "past_due",
      trialEndsAt: null,
      deletionAt: null,
      currentPeriodEnd: null,
      graceEndsAt: null,
      blockedAt: null,
    },
    plan: {
      code: "profissional",
      interval: "annual",
      source: "gateway",
      modules: ["financial", "client_portal"],
      founder: false,
      scheduledChange: null,
      recommended: null,
    },
    billing,
  };
  requireSession.mockResolvedValue({ status: "ok", user });
}

const TOUR_COMPLETED_AT = "2026-10-08T14:03:12.000000Z";

async function renderPage(permissions: string[] = []) {
  const calls = mockFetch([]);
  renderWithProviders(
    <SetupTourProvider permissions={permissions} tourCompletedAt={TOUR_COMPLETED_AT}>
      {await SettingsPage()}
    </SetupTourProvider>,
  );
  return calls;
}

function billingCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes("/billing/"));
}

function detail(term: string) {
  return screen.getByText(term, { selector: "dt" }).nextElementSibling?.textContent;
}

beforeEach(() => {
  requireSession.mockReset();
  mockQuery = "section=subscription";
});

describe("Configurações, seção Assinatura", () => {
  it("mostra a quem gerencia o plano, o ciclo e a situação do /me, com o caminho para a assinatura, sem consultar a cobrança", async () => {
    signedIn({ canManage: true, contactName: "Ana" });

    const calls = await renderPage();

    expect(await screen.findByRole("button", { name: "Assinatura" })).toHaveAttribute("aria-current", "page");
    expect(detail("Plano")).toBe("Profissional (anual)");
    expect(detail("Situação")).toBe("Pagamento pendente");
    expect(screen.getByRole("link", { name: "Gerenciar assinatura" })).toHaveAttribute("href", "/billing");
    expect(billingCalls(calls)).toEqual([]);
  });

  it("não oferece a seção a quem não gerencia, mesmo pedida na URL", async () => {
    signedIn({ canManage: false, contactName: "Maria Souza" });

    await renderPage();

    expect(await screen.findByText("Sessões ativas")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Assinatura" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Gerenciar assinatura" })).not.toBeInTheDocument();
  });
});

describe("Configurações, seção Equipe", () => {
  it("leva quem gerencia a equipe da seção Equipe à seção Permissões, por um link com 44px de altura no toque", async () => {
    mockQuery = "section=team";
    signedIn({ canManage: false, contactName: "Ana" }, ["users.view", "settings.manage-team"]);

    await renderPage();

    const link = await screen.findByRole("link", { name: "Ver o que cada papel pode fazer" });
    expect(link).toHaveAttribute("href", "/settings?section=permissions");
    expect(link).toHaveClass("pointer-coarse:min-h-11");
  });

  it("não mostra o caminho para Permissões a quem só vê a equipe", async () => {
    mockQuery = "section=team";
    signedIn({ canManage: false, contactName: "Ana" }, ["users.view"]);

    await renderPage();

    expect(await screen.findByRole("button", { name: "Equipe" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("link", { name: "Ver o que cada papel pode fazer" })).not.toBeInTheDocument();
  });
});

describe("Configurações, seção Importar pacientes", () => {
  it.each([
    { quem: "gerencia a clínica e cadastra pacientes", permissions: ["settings.manage-clinic", "patients.create"], ve: true },
    { quem: "só gerencia a clínica", permissions: ["settings.manage-clinic"], ve: false },
    { quem: "só cadastra pacientes", permissions: ["patients.create"], ve: false },
  ])("a quem $quem, oferecer a seção pedida na URL é $ve", async ({ permissions, ve }) => {
    mockQuery = "section=import";
    signedIn({ canManage: false, contactName: "Ana" }, permissions);

    await renderPage(permissions);

    expect(await screen.findByRole("button", { name: "Segurança" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Importar pacientes" }) !== null).toBe(ve);
    expect(screen.queryByRole("heading", { name: "Importar pacientes" }) !== null).toBe(ve);
  });
});

describe("Configurações, seção Ajuda", () => {
  const RECEPTION = ["patients.view", "patients.create", "appointments.view-all", "appointments.create"];
  const ADMIN = ["settings.view-clinic", "settings.manage-clinic", "users.view", "users.manage", "settings.manage-team", ...RECEPTION];

  beforeAll(() => {
    Element.prototype.scrollIntoView = jest.fn();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it.each([
    { role: "sem permissão nenhuma", permissions: [] },
    { role: "da recepção", permissions: RECEPTION },
    { role: "de administrador", permissions: ADMIN },
  ])("lista a seção Ajuda e a abre pela URL com o botão de refazer o tour para quem é $role", async ({ permissions }) => {
    mockQuery = "section=help";
    signedIn({ canManage: false, contactName: "Ana" }, permissions);

    await renderPage(permissions);

    expect(await screen.findByRole("button", { name: "Ajuda" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Refazer o tour" })).toBeInTheDocument();
    expect(screen.getByText("O tour mostra as áreas que você acessa e o que dá para fazer em cada uma.")).toBeInTheDocument();
  });

  it("refazer o tour abre, no primeiro passo, o tour com as áreas do papel", async () => {
    mockQuery = "section=help";
    signedIn({ canManage: false, contactName: "Ana" }, RECEPTION);
    await renderPage(RECEPTION);

    await userEvent.setup({ delay: null }).click(await screen.findByRole("button", { name: "Refazer o tour" }));

    await waitFor(() => {
      expect(document.querySelector(".driver-popover-title")?.textContent).toBe("Configurações");
      expect(document.querySelector(".driver-popover-progress-text")?.textContent).toBe("1 de 4");
    });
  });
});

describe("Configurações, padrão das seções", () => {
  const ALL = ["settings.view-clinic", "settings.manage-clinic", "users.view", "users.manage", "settings.manage-team"];

  beforeAll(() => {
    globalThis.ResizeObserver ??= class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });

  it.each([
    ["clinic", ["Dados da clínica", "Dias e horários de atendimento", "Modelo de remuneração", "Lembretes por e-mail"]],
    ["team", ["Gestão de usuários"]],
    ["permissions", ["Permissões da equipe"]],
    ["subscription", ["Assinatura"]],
    ["security", ["E-mail de acesso", "Trocar minha senha", "Sessões ativas"]],
    ["help", ["Ajuda"]],
  ])("na seção %s, cada título é um heading de nível 2 na escala text-h2", async (section, titles) => {
    mockQuery = `section=${section}`;
    signedIn({ canManage: true, contactName: "Ana" }, ALL);

    await renderPage();

    const headings = await screen.findAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.textContent)).toEqual(titles);
    for (const heading of headings) expect(heading).toHaveClass("text-h2");
  });

  it("na seção da clínica, com os dados carregados, não mostra nenhum select nativo", async () => {
    mockQuery = "section=clinic";
    signedIn({ canManage: false, contactName: "Ana" }, ALL);
    mockFetch([
      {
        path: "/api/proxy/api/v1/clinic/settings",
        body: {
          data: {
            id: "c1",
            name: "Clínica Bela",
            timezone: "America/Sao_Paulo",
            uses_commission: false,
            business_hours: [{ weekday: 1, is_open: true, opening_time: "08:00", closing_time: "18:00" }],
          },
        },
      },
    ]);
    const { container } = renderWithProviders(await SettingsPage(), { permissions: ALL });

    await screen.findByLabelText("Nome fantasia *");
    await waitFor(() => expect(screen.getAllByRole("combobox")).toHaveLength(16));
    expect(container.ownerDocument.querySelectorAll('select:not([aria-hidden="true"])')).toHaveLength(0);
  }, 15000);
});
