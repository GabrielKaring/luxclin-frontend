import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicTimezoneProvider } from "@/shared/providers/clinic-timezone-provider";
import { PermissionsProvider } from "@/shared/providers/permissions-provider";
import { ClientsPage } from "./ClientsPage";

const emptyPage = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };

const pendingRequest = {
  id: "r1",
  status: "pending",
  name: "Maria Souza",
  email: "maria.souza@exemplo.com",
  phone: "11988887777",
  client: { id: "c9", name: "Maria Aparecida Souza", cpf: "123.456.789-09" },
  created_at: "2026-11-15T01:30:00Z",
  decided_at: null,
  decided_by_name: null,
};

const TEAM_EDITOR = ["patients.view", "patients.edit"];
const SECTION = { name: "Pedidos de acesso ao portal" };

function requestsPage(rows: unknown[], total = rows.length) {
  return { data: rows, meta: { current_page: 1, last_page: Math.ceil(total / 15) || 1, per_page: 15, total } };
}

function manyRequests(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    ...pendingRequest,
    id: `r${index + 1}`,
    name: `Pessoa ${index + 1}`,
  }));
}

function listCalls(calls: { method: string; url: string }[]) {
  return calls.filter((call) => call.method === "GET" && call.url.includes("/api/v1/portal-link-requests"));
}

function renderAsInTheApp(permissions: string[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <ClinicTimezoneProvider timezone="America/Sao_Paulo">
        <PermissionsProvider permissions={permissions}>
          <ClientsPage />
        </PermissionsProvider>
      </ClinicTimezoneProvider>
    </QueryClientProvider>,
  );
}

describe("pedidos de acesso ao portal sem permissão de editar pacientes", () => {
  it("a quem só lista pacientes, não consulta os pedidos nem mostra a seção, mesmo havendo pendentes", async () => {
    const calls = mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      {
        path: "/api/v1/portal-link-requests?",
        body: { data: [pendingRequest], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 } },
      },
    ]);

    renderWithProviders(<ClientsPage />, { permissions: ["patients.view"] });

    await screen.findByRole("heading", { level: 3, name: /^A clínica ainda não tem pacientes cadastrados$/ });
    expect(screen.queryByRole("region", { name: "Pedidos de acesso ao portal" })).not.toBeInTheDocument();
    expect(screen.queryByText("Maria Souza")).not.toBeInTheDocument();
    expect(calls.some((call) => call.url.includes("/api/v1/portal-link-requests"))).toBe(false);
  });
});

describe("falha ao carregar os pedidos de acesso ao portal", () => {
  it("com erro do servidor, a seção mostra a falha com tentar de novo, e tentar de novo refaz a consulta", async () => {
    mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/portal-link-requests?", status: 500, body: { message: "Server Error" } },
    ]);
    renderAsInTheApp(TEAM_EDITOR);

    const section = await screen.findByRole("region", SECTION);
    const retry = await within(section).findByRole("button", { name: "Tentar novamente" });

    const calls = mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/portal-link-requests?", body: requestsPage([pendingRequest]) },
    ]);
    await userEvent.click(retry);

    expect(await within(section).findByText("Maria Souza")).toBeInTheDocument();
    expect(listCalls(calls)).toHaveLength(1);
  });

  it("com o módulo fora do plano, a seção fica escondida e a consulta não se repete", async () => {
    const calls = mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      {
        path: "/api/v1/portal-link-requests?",
        status: 403,
        body: { error: true, code: "PLAN_UPGRADE_REQUIRED", message: "Recurso indisponível no plano atual." },
      },
    ]);
    renderAsInTheApp(TEAM_EDITOR);

    await screen.findByRole("heading", { level: 3, name: /^A clínica ainda não tem pacientes cadastrados$/ });
    await waitFor(() => expect(listCalls(calls)).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(listCalls(calls)).toHaveLength(1);
    expect(screen.queryByRole("region", SECTION)).not.toBeInTheDocument();
  });
});

describe("pendentes além da página", () => {
  it("com mais pendentes que a página, diz quantos estão sendo mostrados do total", async () => {
    mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/portal-link-requests?", body: requestsPage(manyRequests(15), 20) },
    ]);
    renderAsInTheApp(TEAM_EDITOR);

    const section = await screen.findByRole("region", SECTION);

    expect(section).toHaveTextContent(/mostrando 15 de 20/i);
  });

  it("com todos os pendentes na página, não fala em quantos estão sendo mostrados", async () => {
    mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/portal-link-requests?", body: requestsPage(manyRequests(3)) },
    ]);
    renderAsInTheApp(TEAM_EDITOR);

    const section = await screen.findByRole("region", SECTION);

    expect(section).toHaveTextContent(/3 pedidos de acesso ao portal aguardando aprovação/);
    expect(section).not.toHaveTextContent(/mostrando \d+ de \d+/i);
  });
});

describe("decisão sobre pedido que não existe mais", () => {
  it("quando a recusa responde que o pedido não foi encontrado, a lista volta do servidor sem ele", async () => {
    const state = { rows: [pendingRequest] as unknown[] };
    const reject: FakeRoute = {
      method: "POST",
      path: "/api/v1/portal-link-requests/r1/reject",
      status: 404,
      body: () => {
        state.rows = [];
        return { error: true, code: "NOT_FOUND", message: "Registro não encontrado." };
      },
    };
    const calls = mockFetch([
      { path: "/api/v1/clients?", body: emptyPage },
      { path: "/api/v1/portal-link-requests?", body: () => requestsPage(state.rows) },
      reject,
    ]);
    renderAsInTheApp(TEAM_EDITOR);
    const section = await screen.findByRole("region", SECTION);

    await userEvent.click(within(section).getByRole("button", { name: "Recusar" }));
    const dialog = await screen.findByRole("dialog", { name: "Recusar pedido" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Recusar" }));

    await waitFor(() => expect(screen.queryByRole("region", SECTION)).not.toBeInTheDocument());
    expect(listCalls(calls)).toHaveLength(2);
  });
});
