import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Equipment, EquipmentOccupancyEntry } from "@/shared/types/equipment";
import { fakeResponse, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { EquipmentPanel } from "./EquipmentPanel";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const OCCUPANCY_PATH = "/api/proxy/api/v1/equipment/occupancy";
const EQUIPMENT_PATH = "/api/proxy/api/v1/equipment";

function equipment(id: string, name: string, overrides: Partial<Equipment> = {}): Equipment {
  return {
    id,
    name,
    model: null,
    serial_number: null,
    is_active: true,
    room_id: null,
    room: null,
    sessions_count: 0,
    created_at: "2026-10-01T10:00:00Z",
    ...overrides,
  };
}

const LIST = {
  data: [
    equipment("e1", "Laser Lavieen"),
    equipment("e2", "Criolipólise"),
    equipment("e3", "Radiofrequência", { is_active: false }),
    equipment("e4", "Ultrassom"),
  ],
  meta: { current_page: 1, last_page: 1, per_page: 15, total: 4 },
};

const IN_USE = {
  appointment_id: "a1",
  client_name: "Maria",
  professional_name: "Ana",
  ends_at: "2026-10-14T17:30:00Z",
};

function entry(id: string, overrides: Partial<EquipmentOccupancyEntry>): EquipmentOccupancyEntry {
  return {
    id,
    name: id,
    room: null,
    is_active: true,
    status: "free",
    rate: 0,
    busy_minutes: 0,
    in_use: null,
    maintenance: null,
    ...overrides,
  };
}

const OCCUPANCY = {
  data: {
    date: "2026-10-14",
    rate: 41,
    busy_minutes: 540,
    available_minutes: 1320,
    maintenance_upcoming: 1,
    equipment: [
      entry("e1", { status: "in_use", rate: 50, busy_minutes: 330, in_use: IN_USE }),
      entry("e2", {
        status: "maintenance",
        rate: 20,
        in_use: IN_USE,
        maintenance: { window_id: "m1", ends_at: "2026-10-17T02:00:00Z", notes: null },
      }),
      entry("e3", { is_active: false, status: "inactive", rate: null }),
      entry("e4", { status: "free", rate: null }),
    ],
  },
};

function renderPanel() {
  return renderWithProviders(<EquipmentPanel onCreate={jest.fn()} />);
}

const CONTAINERS = [
  { view: "na tabela", find: () => screen.findByRole("table", { name: "Equipamentos da clínica" }) },
  { view: "no card do celular", find: () => screen.findByRole("list", { name: "Equipamentos da clínica" }) },
];

async function itemsIn(find: () => Promise<HTMLElement>) {
  const container = await find();
  await within(container).findByText("Laser Lavieen");
  return (name: string) => within(container).getByText(name).closest("tr, li") as HTMLElement;
}

describe("EquipmentPanel, ocupação dos aparelhos", () => {
  it.each(CONTAINERS)(
    "$view mostra o estado de cada aparelho com cliente, profissional e fim no fuso da clínica, a manutenção vencendo o uso, o inativo sem taxa e o dia fechado",
    async ({ find }) => {
      mockFetch([
        { path: OCCUPANCY_PATH, body: OCCUPANCY },
        { path: EQUIPMENT_PATH, body: LIST },
      ]);
      renderPanel();

      const item = await itemsIn(find);
      await waitFor(() => expect(item("Laser Lavieen")).toHaveTextContent("Em uso"));

      expect(item("Laser Lavieen")).toHaveTextContent("Maria · Ana até 14:30");
      expect(within(item("Laser Lavieen")).getByRole("meter", { name: "Ocupação hoje" })).toHaveAttribute("value", "50");

      expect(item("Criolipólise")).toHaveTextContent("Manutenção");
      expect(item("Criolipólise")).toHaveTextContent("previsão de retorno 16/10/2026");
      expect(item("Criolipólise")).not.toHaveTextContent("Maria");

      expect(item("Radiofrequência")).toHaveTextContent("Inativo");
      expect(item("Radiofrequência")).not.toHaveTextContent("Ocupação hoje");

      expect(item("Ultrassom")).toHaveTextContent("Livre");
      expect(item("Ultrassom")).toHaveTextContent("Fechada");

      expect(screen.getByRole("meter", { name: "Ocupação dos equipamentos hoje" })).toHaveAttribute("value", "41");
    },
  );

  it("quando a ocupação falha, lista os aparelhos com a ocupação indisponível na tabela, no card e na taxa geral", async () => {
    mockFetch([
      { path: OCCUPANCY_PATH, status: 500, body: { message: "erro" } },
      { path: EQUIPMENT_PATH, body: LIST },
    ]);
    renderPanel();

    for (const { find } of CONTAINERS) {
      const item = await itemsIn(find);
      await waitFor(() => expect(item("Laser Lavieen")).toHaveTextContent("Indisponível"));
      expect(item("Ultrassom")).toHaveTextContent("Indisponível");
    }
    expect(screen.getByText("Ocupação dos equipamentos hoje").parentElement).toHaveTextContent("Indisponível");
    expect(screen.queryByRole("status", { name: /Carregando ocupação/ })).not.toBeInTheDocument();
  });

  it("enquanto a ocupação carrega, lista os aparelhos com o placeholder no lugar do estado e da taxa geral", async () => {
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL) =>
      String(input).includes(OCCUPANCY_PATH)
        ? new Promise<Response>(() => {})
        : fakeResponse(200, LIST),
    ) as typeof fetch;
    renderPanel();

    for (const { find } of CONTAINERS) {
      const item = await itemsIn(find);
      expect(within(item("Laser Lavieen")).getByRole("status", { name: "Carregando ocupação" })).toBeInTheDocument();
    }
    expect(screen.getByRole("status", { name: "Carregando ocupação dos equipamentos" })).toBeInTheDocument();
    expect(screen.queryByText("Indisponível")).not.toBeInTheDocument();
  });

  it.each([
    {
      situation: "todos os aparelhos inativos",
      equipment: [
        entry("e1", { is_active: false, status: "inactive", rate: null }),
        entry("e2", { is_active: false, status: "inactive", rate: null }),
      ],
      expected: "Sem aparelho ativo",
    },
    { situation: "nenhum aparelho cadastrado", equipment: [], expected: "Sem aparelho ativo" },
    {
      situation: "dia fechado com aparelho ativo",
      equipment: [
        entry("e1", { status: "free", rate: null }),
        entry("e2", { is_active: false, status: "inactive", rate: null }),
      ],
      expected: "Fechada",
    },
  ])("a taxa geral sem valor com $situation mostra $expected", async ({ equipment, expected }) => {
    mockFetch([
      { path: OCCUPANCY_PATH, body: { data: { ...OCCUPANCY.data, rate: null, equipment } } },
      { path: EQUIPMENT_PATH, body: LIST },
    ]);
    renderPanel();

    const summary = (await screen.findByText("Ocupação dos equipamentos hoje")).parentElement;
    await waitFor(() => expect(summary).toHaveTextContent(expected));
    expect(summary).not.toHaveTextContent(/41/);
  });

  it("a taxa geral continua visível quando a busca não encontra aparelho", async () => {
    const user = userEvent.setup();
    mockFetch([
      { path: OCCUPANCY_PATH, body: OCCUPANCY },
      { path: "search=zzz", body: { data: [], meta: { ...LIST.meta, total: 0 } } },
      { path: EQUIPMENT_PATH, body: LIST },
    ]);
    renderPanel();

    await screen.findAllByText("Laser Lavieen");
    await user.type(screen.getByPlaceholderText("Buscar por nome..."), "zzz");
    await screen.findByText("Nenhum equipamento encontrado", undefined, { timeout: 3000 });

    expect(screen.getByRole("meter", { name: "Ocupação dos equipamentos hoje" })).toHaveAttribute("value", "41");
  });

  it("a taxa geral continua visível quando só a lista de aparelhos falha", async () => {
    mockFetch([
      { path: OCCUPANCY_PATH, body: OCCUPANCY },
      { path: EQUIPMENT_PATH, status: 500, body: { message: "erro" } },
    ]);
    renderPanel();

    await screen.findByText("Não foi possível carregar os equipamentos");
    expect(
      await screen.findByRole("meter", { name: "Ocupação dos equipamentos hoje" }),
    ).toHaveAttribute("value", "41");
  });

  it("no card do celular, a chave de ativo desativa o aparelho e a lixeira confirma e exclui o aparelho do card", async () => {
    const user = userEvent.setup();
    const calls = mockFetch([
      { path: OCCUPANCY_PATH, body: OCCUPANCY },
      { method: "POST", path: `${EQUIPMENT_PATH}/e1/deactivate`, body: {} },
      { method: "DELETE", path: `${EQUIPMENT_PATH}/e4`, status: 204, body: {} },
      { path: EQUIPMENT_PATH, body: LIST },
    ]);
    renderPanel();

    const cards = await screen.findByRole("list", { name: "Equipamentos da clínica" });
    await within(cards).findByText("Laser Lavieen");

    await user.click(within(cards).getByRole("switch", { name: "Equipamento ativo: Laser Lavieen" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ method: "POST", url: `${EQUIPMENT_PATH}/e1/deactivate` }),
    );

    await user.click(within(cards).getByRole("button", { name: "Excluir Ultrassom" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir equipamento" });
    expect(dialog).toHaveTextContent("Ultrassom");
    await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(calls).toContainEqual({ method: "DELETE", url: `${EQUIPMENT_PATH}/e4` }));
  });
});
