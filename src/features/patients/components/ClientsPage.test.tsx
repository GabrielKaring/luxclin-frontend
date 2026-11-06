import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientsPage } from "./ClientsPage";

const IMPERATIVE_TITLE = /^(?!Nenhum|A clínica ainda não tem)/;
const NEUTRAL_TITLE = /^A clínica ainda não tem pacientes cadastrados$/;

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

  it("oferece cadastrar paciente no vazio de primeiro uso e no cabeçalho a quem pode criar, e o botão do vazio abre a gaveta de novo paciente", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });

    expect(await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo paciente/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Cadastrar paciente/ }));

    expect(await screen.findByRole("dialog", { name: "Novo paciente" })).toBeInTheDocument();
  });

  it("mostra o primeiro uso com título neutro e sem botão a quem lista a clínica mas não cria paciente", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    expect(await screen.findByRole("heading", { level: 3, name: NEUTRAL_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cadastrar paciente/ })).not.toBeInTheDocument();
  });

  it("com busca sem resultado mostra o vazio compacto, e Limpar busca esvazia o campo e volta ao primeiro uso", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);
    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });
    await screen.findByRole("button", { name: /Cadastrar paciente/ });

    await userEvent.type(screen.getByRole("textbox", { name: "Buscar paciente por nome, CPF ou telefone" }), "Zuleica");

    expect(await screen.findByText("Nenhum paciente corresponde a “Zuleica”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cadastrar paciente/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(await screen.findByRole("button", { name: /Cadastrar paciente/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Buscar paciente por nome, CPF ou telefone" })).toHaveValue("");
  });

  it("só com o filtro de situação, a lista vazia cita o filtro, e Limpar filtros volta a Todos e ao primeiro uso", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);
    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });
    await screen.findByRole("button", { name: /Cadastrar paciente/ });

    await userEvent.click(screen.getByRole("button", { name: "Inativos" }));

    expect(await screen.findByText("Nenhum paciente em “Inativos”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(await screen.findByRole("button", { name: /Cadastrar paciente/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
  });

  it("com filtro de situação e busca sem resultado, Limpar filtros esvazia o campo, volta a Todos e ao primeiro uso", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);
    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });
    await screen.findByRole("button", { name: /Cadastrar paciente/ });

    await userEvent.click(screen.getByRole("button", { name: "Inativos" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Buscar paciente por nome, CPF ou telefone" }), "Zuleica");

    expect(await screen.findByText("Nenhum paciente corresponde a “Zuleica”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(await screen.findByRole("button", { name: /Cadastrar paciente/ })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Buscar paciente por nome, CPF ou telefone" })).toHaveValue("");
    expect(screen.getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "true");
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

    renderWithProviders(<ClientsPage />, { permissions: ["patients.create", "patients.view"] });

    const table = screen.getByRole("table", { name: "Pacientes" });
    expect(await within(table).findByText("Ana Lima")).toBeInTheDocument();
    expect(screen.getByText("Mostrando 1 a 1 de 1 pacientes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Cadastrar paciente/ })).not.toBeInTheDocument();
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

  it("na linha da tabela, o nome e o e-mail cortados com reticências mostram o texto inteiro no título, e o link segue nomeado pelo nome inteiro", async () => {
    const longName = "Maria Aparecida dos Santos Vasconcelos de Albuquerque";
    const longEmail = "maria.aparecida.vasconcelos.albuquerque@clinica-exemplo.com.br";
    mockFetch([
      {
        path: "/api/v1/clients?",
        body: {
          data: [{ ...anaLima, full_name: longName, email: longEmail }],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
        },
      },
    ]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    const table = screen.getByRole("table", { name: "Pacientes" });
    const link = await within(table).findByRole("link", { name: longName });
    expect(link).toHaveAttribute("title", longName);
    expect(link).toHaveClass("truncate");
    const email = within(table).getByText(longEmail);
    expect(email).toHaveAttribute("title", longEmail);
    expect(email).toHaveClass("truncate");
  });

  it("oferece Exportar pacientes no cabeçalho a quem tem patients.export", async () => {
    mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/clients/exports/latest", status: 204 },
    ]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view", "patients.export"] });

    expect(await screen.findByRole("button", { name: "Exportar pacientes" })).toBeInTheDocument();
  });

  it("sem patients.export não mostra Exportar pacientes nem consulta exportações", async () => {
    const calls = mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view", "patients.create"] });

    await screen.findByRole("button", { name: /Novo paciente/ });
    expect(screen.queryByRole("button", { name: "Exportar pacientes" })).not.toBeInTheDocument();
    expect(calls.some((call) => call.url.includes("/clients/export"))).toBe(false);
  });

  it("mostra a lupa da busca em neutral-500", async () => {
    mockFetch([{ path: "/api/v1/clients?", body: emptyPage }]);

    const { container } = renderWithProviders(<ClientsPage />);

    await screen.findByText("Nenhum paciente atendido ainda");
    expect(container.querySelector("svg.lucide-search")).toHaveClass("text-neutral-500");
  });
});
