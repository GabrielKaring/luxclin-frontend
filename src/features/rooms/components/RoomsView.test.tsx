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

const DENIED_NOTICE = /Seu perfil não tem acesso às salas e aos equipamentos da clínica/;
const NOT_FOUND = { status: 404, body: { code: "NOT_FOUND" } };

const LISTS = {
  rooms: "/api/proxy/api/v1/rooms?",
  equipment: "/api/proxy/api/v1/equipment?",
  maintenance: "/api/proxy/api/v1/maintenance-windows?",
  roomOccupancy: "/api/proxy/api/v1/rooms/occupancy",
  equipmentOccupancy: "/api/proxy/api/v1/equipment/occupancy",
} as const;

type ListName = keyof typeof LISTS;

const DEFAULT_RESPONSE: Record<ListName, Omit<FakeRoute, "path">> = {
  rooms: { body: EMPTY },
  equipment: { body: EMPTY },
  maintenance: { body: EMPTY },
  roomOccupancy: NOT_FOUND,
  equipmentOccupancy: NOT_FOUND,
};

function serve(overrides: Partial<Record<ListName, Omit<FakeRoute, "path">>> = {}, first: FakeRoute[] = []) {
  return mockFetch([
    ...first,
    { path: "/api/proxy/api/v1/equipment/lookup", ...NOT_FOUND },
    ...(Object.keys(LISTS) as ListName[]).map((name) => ({
      path: LISTS[name],
      ...DEFAULT_RESPONSE[name],
      ...overrides[name],
    })),
  ]);
}

function callsTo(calls: FetchCall[], name: ListName) {
  return calls.filter((call) => call.url.includes(LISTS[name])).length;
}

function callsMatching(calls: FetchCall[], fragment: string) {
  return calls.filter((call) => call.url.includes(fragment)).length;
}

function expectWholePageDenied() {
  expect(screen.getByRole("heading", { level: 1, name: "Salas e equipamentos" })).toBeInTheDocument();
  expect(screen.getByText(DENIED_NOTICE)).toBeInTheDocument();
  expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  expect(screen.queryAllByRole("button")).toHaveLength(0);
  expect(screen.queryByText(/O servidor não respondeu/)).not.toBeInTheDocument();
}

const FIRST_PAGE_OF_TWO = { current_page: 1, last_page: 2, per_page: 15, total: 16 };

const ONE_ROOM_PAGE = {
  data: [{ id: "r1", name: "Sala Rosa", capacity: 1, is_active: true, created_at: "2026-10-01T10:00:00Z" }],
  meta: FIRST_PAGE_OF_TWO,
};

const ONE_EQUIPMENT_PAGE = {
  data: [
    {
      id: "e1",
      name: "Laser Lavieen",
      model: null,
      serial_number: null,
      is_active: true,
      room_id: null,
      room: null,
      sessions_count: 0,
      created_at: "2026-10-01T10:00:00Z",
    },
  ],
  meta: FIRST_PAGE_OF_TWO,
};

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
  it.each<{ denied: ListName; tab: string | null }>([
    { denied: "rooms", tab: null },
    { denied: "equipment", tab: null },
    { denied: "maintenance", tab: "maintenance" },
    { denied: "roomOccupancy", tab: null },
    { denied: "equipmentOccupancy", tab: "equipment" },
  ])(
    "403 na leitura $denied troca a página inteira pelo aviso de falta de permissão, sem abas nem botões, e não repete a chamada",
    async ({ denied, tab }) => {
      const calls = serve({ [denied]: FORBIDDEN });
      renderView(tab, [MANAGE]);

      expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
      expectWholePageDenied();
      expect(callsTo(calls, denied)).toBe(1);
    },
  );

  it.each([
    { name: "Salas", tab: null, firstPage: ONE_ROOM_PAGE, list: "/api/proxy/api/v1/rooms?" },
    { name: "Equipamentos", tab: "equipment", firstPage: ONE_EQUIPMENT_PAGE, list: "/api/proxy/api/v1/equipment?" },
  ])(
    "na aba $name, 403 ao buscar com a tela já carregada troca a página inteira pelo aviso de falta de permissão, com uma chamada só",
    async ({ tab, firstPage, list }) => {
      const deniedSearch = `${list}page=1&search=Laser`;
      const calls = serve({}, [
        { path: deniedSearch, ...FORBIDDEN },
        { path: list, body: firstPage },
      ]);
      renderView(tab, [MANAGE]);
      await screen.findByRole("navigation", { name: "Paginação" });

      await userEvent.type(screen.getByPlaceholderText("Buscar por nome..."), "Laser");

      expect(await screen.findByText(DENIED_NOTICE, undefined, { timeout: 3000 })).toBeInTheDocument();
      expectWholePageDenied();
      expect(callsMatching(calls, deniedSearch)).toBe(1);
    },
  );

  it.each([
    { name: "Salas", tab: null, firstPage: ONE_ROOM_PAGE, list: "/api/proxy/api/v1/rooms?" },
    { name: "Equipamentos", tab: "equipment", firstPage: ONE_EQUIPMENT_PAGE, list: "/api/proxy/api/v1/equipment?" },
  ])(
    "na aba $name, 403 ao ir para a página 2 troca a página inteira pelo aviso de falta de permissão, com uma chamada só",
    async ({ tab, firstPage, list }) => {
      const deniedPage = `${list}page=2`;
      const calls = serve({}, [
        { path: deniedPage, ...FORBIDDEN },
        { path: list, body: firstPage },
      ]);
      renderView(tab, [MANAGE]);

      await userEvent.click(await screen.findByRole("button", { name: "Próxima página" }));

      expect(await screen.findByText(DENIED_NOTICE)).toBeInTheDocument();
      expectWholePageDenied();
      expect(callsMatching(calls, deniedPage)).toBe(1);
    },
  );

  it("500 na ocupação de salas e de equipamentos mantém a tela com as abas e a ocupação indisponível, sem o aviso de falta de permissão", async () => {
    const SERVER_ERROR = { status: 500, body: { message: "erro" } };
    serve({ equipment: { body: ONE_EQUIPMENT_PAGE }, roomOccupancy: SERVER_ERROR, equipmentOccupancy: SERVER_ERROR });
    renderView("equipment", [MANAGE]);

    const summary = await screen.findByText("Ocupação dos equipamentos hoje", undefined, { timeout: 4000 });
    expect(summary.parentElement).toHaveTextContent("Indisponível");
    expect(screen.getByRole("tab", { name: /^Equipamentos/ })).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });

  it("403 de clínica bloqueada na lista de manutenções troca a página inteira pelo bloqueio, não pela falta de permissão", async () => {
    serve({
      maintenance: {
        status: 403,
        body: { error: true, code: "CLINIC_ACCESS_BLOCKED", message: "Bloqueada", status: "blocked" },
      },
    });
    renderView("maintenance", [MANAGE]);

    expect(await screen.findByText("O acesso da clínica está bloqueado")).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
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

describe("RoomsView, ocupação das salas", () => {
  it("enquanto a ocupação carrega, os indicadores e o cartão da sala mostram carregamento, não um valor", async () => {
    serve({ rooms: { body: ONE_ROOM_PAGE } });
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes(LISTS.roomOccupancy) ? new Promise<Response>(() => {}) : answered(input, init),
    ) as typeof fetch;
    renderView(null, [MANAGE]);

    await screen.findByRole("heading", { level: 3, name: "Sala Rosa" });

    expect(screen.getByText("Carregando os indicadores das salas")).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Carregando ocupação" })).toBeInTheDocument();
    expect(screen.queryByText("Ocupação indisponível")).not.toBeInTheDocument();
  });

  it("500 na ocupação avisa nos indicadores com tentar de novo e marca a ocupação da sala como indisponível", async () => {
    serve({ rooms: { body: ONE_ROOM_PAGE }, roomOccupancy: { status: 500, body: { message: "erro" } } });
    renderView(null, [MANAGE]);

    expect(
      await screen.findByText("Não foi possível carregar os indicadores das salas.", undefined, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    expect(screen.getByText("Ocupação indisponível")).toBeInTheDocument();
    expect(screen.queryByText("Carregando os indicadores das salas")).not.toBeInTheDocument();
  });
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
