import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useForm } from "react-hook-form";
import { pagedList, servePagedLists } from "../../../../tests/support/pagedLists";
import { renderWithProviders } from "../../../../tests/support/render";
import type { AppointmentForm } from "../schemas";
import { PatientSelect, ProcedureSelect } from "./AppointmentLookupFields";

interface Row {
  id: string;
  name: string;
  active: boolean;
}

const CLIENTS_PATH = "/api/proxy/api/v1/clients";
const PROCEDURES_PATH = "/api/proxy/api/v1/procedures";

function numbered(prefix: string, count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    name: `${prefix} ${String(i + 1).padStart(2, "0")}`,
    active: true,
  }));
}

function serveLookups({
  clients = numbered("Paciente", 17),
  procedures = numbered("Procedimento", 3),
  clientsStatus = () => 200,
}: { clients?: Row[]; procedures?: Row[]; clientsStatus?: () => number } = {}) {
  const server = servePagedLists([
    pagedList({
      path: CLIENTS_PATH,
      rows: clients.map((row) => ({ id: row.id, full_name: row.name, is_active: row.active })),
      name: (client) => client.full_name,
      active: (client) => client.is_active,
      status: clientsStatus,
    }),
    pagedList({
      path: PROCEDURES_PATH,
      rows: procedures.map((row, i) => ({ id: row.id, name: row.name, active: row.active, duration_minutes: 30 * (i + 1) })),
      name: (procedure) => procedure.name,
      active: (procedure) => procedure.active,
    }),
  ]);
  return {
    clientParams: () => server.params(CLIENTS_PATH),
    procedureParams: () => server.params(PROCEDURES_PATH),
  };
}

function Form() {
  const { control } = useForm<AppointmentForm>();
  return (
    <>
      <PatientSelect control={control} />
      <ProcedureSelect control={control} />
    </>
  );
}

async function openPatients(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Paciente *" }));
  return screen.getByRole("searchbox", { name: "Buscar paciente" });
}

describe("PatientSelect", () => {
  it("pede só pacientes ativos em páginas de 10 e permite escolher o 16º paciente na página 2", async () => {
    const server = serveLookups();
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);
    expect(await screen.findByRole("button", { name: "Paciente 10" })).toBeInTheDocument();
    expect(server.clientParams()[0]).toEqual({ active: "true", page: "1", per_page: "10" });

    await user.click(screen.getByRole("button", { name: "Página 2" }));
    await user.click(await screen.findByRole("button", { name: "Paciente 16" }));

    expect(screen.getByRole("button", { name: "Paciente *" })).toHaveTextContent("Paciente 16");
  });

  it("buscar a partir da página 2 manda o termo e volta para a página 1", async () => {
    const server = serveLookups();
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    const search = await openPatients(user);
    await user.click(await screen.findByRole("button", { name: "Página 2" }));
    await screen.findByRole("button", { name: "Paciente 16" });
    await user.type(search, "Paciente 1");

    await waitFor(() =>
      expect(server.clientParams().at(-1)).toEqual({
        active: "true",
        page: "1",
        per_page: "10",
        search: "Paciente 1",
      }),
    );
    expect(await screen.findByRole("button", { name: "Paciente 10" })).toBeInTheDocument();
  });

  it("trocar o tamanho da página a partir da página 2 volta para a página 1", async () => {
    const server = serveLookups({ clients: numbered("Paciente", 120) });
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);
    await user.click(await screen.findByRole("button", { name: "Página 2" }));
    await screen.findByRole("button", { name: "Paciente 11" });
    await user.selectOptions(screen.getByRole("combobox", { name: "Itens por página" }), "25");

    await waitFor(() =>
      expect(server.clientParams().at(-1)).toEqual({ active: "true", page: "1", per_page: "25" }),
    );
    expect(await screen.findByRole("button", { name: "Paciente 25" })).toBeInTheDocument();
  });

  it("mostra carregando enquanto a primeira página não chega", async () => {
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);

    expect(screen.getByRole("status")).toHaveTextContent("Carregando pacientes...");
  });

  it("no erro mostra a mensagem e Tentar novamente recarrega a lista", async () => {
    let failing = true;
    serveLookups({ clientsStatus: () => (failing ? 429 : 200) });
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);
    expect(await screen.findByText("Erro ao carregar os pacientes.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Paciente 01" })).not.toBeInTheDocument();

    failing = false;
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByRole("button", { name: "Paciente 01" })).toBeInTheDocument();
    expect(screen.queryByText("Erro ao carregar os pacientes.")).not.toBeInTheDocument();
  });

  it("sem pacientes ativos e sem busca orienta a cadastrar", async () => {
    serveLookups({ clients: [{ id: "c1", name: "Inativa", active: false }] });
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);

    expect(await screen.findByText("Nenhum paciente ativo cadastrado. Cadastre o paciente em Pacientes.")).toBeInTheDocument();
  });

  it("sem itens na lista não oferece a troca do tamanho da página", async () => {
    serveLookups({ clients: [] });
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await openPatients(user);
    await screen.findByText("Nenhum paciente ativo cadastrado. Cadastre o paciente em Pacientes.");

    expect(screen.queryByRole("combobox", { name: "Itens por página" })).not.toBeInTheDocument();
  });

  it("busca sem resultado avisa que nada foi encontrado para a busca", async () => {
    serveLookups();
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    const search = await openPatients(user);
    await screen.findByRole("button", { name: "Paciente 01" });
    await user.type(search, "inexistente");

    expect(await screen.findByText("Nenhum paciente encontrado para a busca.")).toBeInTheDocument();
  });
});

describe("ProcedureSelect", () => {
  it("pede só procedimentos ativos em páginas de 10 e rotula cada um com nome e duração", async () => {
    const server = serveLookups();
    const user = userEvent.setup();
    renderWithProviders(<Form />);

    await user.click(screen.getByRole("button", { name: "Procedimento *" }));
    const list = await screen.findByRole("list", { name: "Procedimento" });

    expect(within(list).getByRole("button", { name: "Procedimento 02 (60min)" })).toBeInTheDocument();
    expect(server.procedureParams()[0]).toEqual({ active: "true", page: "1", per_page: "10" });
  });
});
