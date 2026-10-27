import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TanstackProvider } from "@/shared/providers/tanstack-provider";
import { type FakeRoute, type FetchCall, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { RoomsView } from "./RoomsView";

let currentTab: string | null = null;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(currentTab ? { tab: currentTab } : {}),
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const MANAGE = "resources.manage";
const EMPTY = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };
const IMPERATIVE_TITLE = /^(?!Nenhum|A clínica ainda não tem)/;
const FORBIDDEN = { status: 403, body: { code: "FORBIDDEN", message: "Proibido" } };

const LISTS = {
  rooms: "/api/proxy/api/v1/rooms?",
  equipment: "/api/proxy/api/v1/equipment?",
  maintenance: "/api/proxy/api/v1/maintenance-windows?",
} as const;

type ListName = keyof typeof LISTS;

function serve(overrides: Partial<Record<ListName, Omit<FakeRoute, "path">>> = {}) {
  return mockFetch([
    { path: "/api/proxy/api/v1/rooms/occupancy", status: 404, body: { code: "NOT_FOUND" } },
    { path: "/api/proxy/api/v1/equipment/occupancy", status: 404, body: { code: "NOT_FOUND" } },
    { path: "/api/proxy/api/v1/equipment/lookup", status: 404, body: { code: "NOT_FOUND" } },
    ...(Object.keys(LISTS) as ListName[]).map((name) => ({
      path: LISTS[name],
      body: EMPTY,
      ...overrides[name],
    })),
  ]);
}

function callsTo(calls: FetchCall[], name: ListName) {
  return calls.filter((call) => call.url.includes(LISTS[name])).length;
}

function renderView(tab: string | null, permissions: string[]) {
  currentTab = tab;
  return renderWithProviders(
    <TanstackProvider>
      <RoomsView />
    </TanstackProvider>,
    { permissions },
  );
}

describe("RoomsView, acesso", () => {
  it.each<ListName>(["rooms", "equipment"])(
    "403 na lista %s troca a página pelo aviso de falta de permissão, sem nenhum botão, e não repete a chamada",
    async (denied) => {
      const calls = serve({ [denied]: FORBIDDEN });
      renderView(null, [MANAGE]);

      expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
      expect(screen.getByText(/Seu perfil não tem acesso às salas e aos equipamentos da clínica/)).toBeInTheDocument();
      expect(screen.queryAllByRole("button")).toHaveLength(0);
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(callsTo(calls, denied)).toBe(1);
    },
  );

  it("403 na lista de manutenções mostra o aviso de falta de permissão no lugar da nova tentativa, sem repetir a chamada", async () => {
    const calls = serve({ maintenance: FORBIDDEN });
    renderView("maintenance", [MANAGE]);

    expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
    expect(screen.queryByText("Não foi possível carregar as manutenções")).not.toBeInTheDocument();
    expect(callsTo(calls, "maintenance")).toBe(1);
  });

  it("403 de clínica bloqueada na lista de manutenções mostra o bloqueio, não a falta de permissão", async () => {
    serve({
      maintenance: {
        status: 403,
        body: { error: true, code: "CLINIC_ACCESS_BLOCKED", message: "Bloqueada", status: "blocked" },
      },
    });
    renderView("maintenance", [MANAGE]);

    expect(await screen.findByText("O acesso da clínica está bloqueado")).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });

  it.each([
    { name: "Salas", tab: null, neutral: /^A clínica ainda não tem salas cadastradas$/, imperative: IMPERATIVE_TITLE, labels: ["Nova sala", "Agendar manutenção"] },
    { name: "Equipamentos", tab: "equipment", neutral: /^A clínica ainda não tem equipamentos cadastrados$/, imperative: IMPERATIVE_TITLE, labels: ["Novo equipamento", "Agendar manutenção"] },
    { name: "Manutenções", tab: "maintenance", neutral: "Nenhuma manutenção agendada", imperative: "Nenhuma manutenção agendada", labels: ["Agendar manutenção"] },
  ])(
    "na aba $name, o vazio tem título neutro sem a permissão de gerenciar recursos, e com ela os botões de criar aparecem no cabeçalho e no vazio",
    async ({ tab, neutral, imperative, labels }) => {
      serve();
      const { unmount } = renderView(tab, []);

      expect(await screen.findByRole("heading", { level: 3, name: neutral })).toBeInTheDocument();
      for (const label of labels) {
        expect(screen.queryByRole("button", { name: label })).not.toBeInTheDocument();
      }
      unmount();

      renderView(tab, [MANAGE]);

      expect(await screen.findByRole("heading", { level: 3, name: imperative })).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: labels[0] })).toHaveLength(2);
      for (const label of labels.slice(1)) {
        expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
      }
    },
  );
});

describe("RoomsView, lista vazia", () => {
  it.each([
    { name: "Salas", tab: null, create: "Nova sala" },
    { name: "Equipamentos", tab: "equipment", create: "Novo equipamento" },
  ])("na aba $name, o botão do primeiro uso abre a mesma gaveta do cabeçalho", async ({ tab, create }) => {
    serve();
    renderView(tab, [MANAGE]);
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    const [, emptyStateButton] = screen.getAllByRole("button", { name: create });
    await userEvent.click(emptyStateButton);

    expect(await screen.findByRole("dialog", { name: create })).toBeInTheDocument();
  });

  it.each([
    { name: "Salas", tab: null, noMatch: "Nenhuma sala corresponde a “Laser”." },
    { name: "Equipamentos", tab: "equipment", noMatch: "Nenhum equipamento corresponde a “Laser”." },
  ])(
    "na aba $name, busca sem resultado mostra o vazio compacto, e Limpar busca esvazia o campo e volta ao primeiro uso",
    async ({ tab, noMatch }) => {
      serve();
      renderView(tab, [MANAGE]);
      await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

      await userEvent.type(screen.getByPlaceholderText("Buscar por nome..."), "Laser");

      expect(await screen.findByText(noMatch)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

      expect(await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE })).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Buscar por nome...")).toHaveValue("");
    },
  );
});

describe("RoomsView, abas", () => {
  it("as abas atendem pelo nome e o contador de cada uma só aparece a partir de telas pequenas", async () => {
    serve({ rooms: { body: { ...EMPTY, meta: { ...EMPTY.meta, total: 7 } } } });
    renderView(null, [MANAGE]);

    const roomsTab = await screen.findByRole("tab", { name: /^Salas/ });
    const counter = await screen.findByText("7");

    expect(roomsTab).toContainElement(counter);
    expect(counter).toHaveClass("hidden", "sm:inline");
    expect(screen.getByRole("tab", { name: /^Equipamentos/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Manutenções" })).toBeInTheDocument();
  });
});
