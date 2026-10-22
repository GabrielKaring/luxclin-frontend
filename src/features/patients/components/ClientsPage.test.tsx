import { screen, within } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientsPage } from "./ClientsPage";

const emptyPage = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };

const anaLima = {
  id: "c1",
  full_name: "Ana Lima",
  cpf: "12345678909",
  phone: "11999990000",
  email: null,
  is_active: true,
  is_vip: false,
  sessions_count: 3,
  last_visit_at: "2026-09-01T12:00:00Z",
};

describe("ClientsPage", () => {
  it("mostra a lista vazia de atendidos sem oferecer cadastro a quem não lista a clínica nem cria paciente", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    renderWithProviders(<ClientsPage />);

    expect(await screen.findByText("Nenhum paciente atendido ainda")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo paciente/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cadastrar paciente/ })).not.toBeInTheDocument();
  });

  it("oferece cadastrar paciente no vazio e no cabeçalho a quem pode criar", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });

    expect(await screen.findByRole("button", { name: /Cadastrar paciente/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo paciente/ })).toBeInTheDocument();
  });

  it("mostra a falha de carregamento quando a lista responde com erro", async () => {
    mockFetch([{ path: "/api/v1/clients?", status: 500, body: {} }]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    expect(await screen.findByText("Não foi possível carregar os pacientes")).toBeInTheDocument();
  });

  it("troca o estado vazio pela linha do paciente e pela paginação quando há pacientes", async () => {
    mockFetch([
      {
        path: "/api/v1/clients?",
        body: { data: [anaLima], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 } },
      },
    ]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    const table = screen.getByRole("table", { name: "Pacientes" });
    expect(await within(table).findByText("Ana Lima")).toBeInTheDocument();
    expect(screen.getByText("Mostrando 1 a 1 de 1 pacientes")).toBeInTheDocument();
    expect(screen.queryByText("Nenhum paciente encontrado")).not.toBeInTheDocument();
  });

  it("mostra cada paciente em card com nome, selos, contato e o mesmo link da linha da tabela", async () => {
    const inactiveVip = { ...anaLima, id: "c2", is_vip: true, is_active: false, email: "ana@exemplo.com" };
    mockFetch([
      {
        path: "/api/v1/clients?",
        body: { data: [inactiveVip], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 } },
      },
    ]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    const card = within(await screen.findByRole("list", { name: "Pacientes" })).getByRole("listitem");
    const rowLink = within(screen.getByRole("table", { name: "Pacientes" })).getByRole("link", { name: "Ana Lima" });

    expect(within(card).getByRole("link", { name: "Ana Lima" })).toHaveAttribute("href", "/patients/c2");
    expect(rowLink).toHaveAttribute("href", "/patients/c2");
    expect(within(card).getByText("VIP")).toBeInTheDocument();
    expect(within(card).getByText("Inativo")).toBeInTheDocument();
    expect(within(card).getByText("11999990000")).toBeInTheDocument();
    expect(within(card).getByText("ana@exemplo.com")).toBeInTheDocument();
  });

  it("mostra a lupa da busca em neutral-500", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    const { container } = renderWithProviders(<ClientsPage />);

    await screen.findByText("Nenhum paciente atendido ainda");
    expect(container.querySelector("svg.lucide-search")).toHaveClass("text-neutral-500");
  });
});
