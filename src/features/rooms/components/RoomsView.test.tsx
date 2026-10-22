import { screen } from "@testing-library/react";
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
    { name: "Salas", tab: null, empty: "Nenhuma sala cadastrada", labels: ["Nova sala", "Agendar manutenção"] },
    { name: "Equipamentos", tab: "equipment", empty: "Nenhum equipamento cadastrado", labels: ["Novo equipamento", "Agendar manutenção"] },
    { name: "Manutenções", tab: "maintenance", empty: "Nenhuma manutenção agendada", labels: ["Agendar manutenção"] },
  ])(
    "na aba $name, os botões de criar aparecem no cabeçalho e no vazio só com a permissão de gerenciar recursos",
    async ({ tab, empty, labels }) => {
      serve();
      const { unmount } = renderView(tab, []);

      expect(await screen.findByText(empty)).toBeInTheDocument();
      for (const label of labels) {
        expect(screen.queryByRole("button", { name: label })).not.toBeInTheDocument();
      }
      unmount();

      renderView(tab, [MANAGE]);

      expect(await screen.findByText(empty)).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: labels[0] })).toHaveLength(2);
      for (const label of labels.slice(1)) {
        expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
      }
    },
  );
});
