import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { professional } from "../../../../tests/support/factories";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProfessionalsView } from "./ProfessionalsView";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
}));

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message:
    "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
  status: "blocked",
};

const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

const IMPERATIVE_TITLE = /^(?!Nenhum|A clínica ainda não tem)/;
const NEUTRAL_TITLE = /^A clínica ainda não tem profissionais cadastrados$/;

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

function renderTeam(team: ReturnType<typeof professional>[], permissions: string[] = []) {
  mockFetch([{ path: "/api/proxy/api/v1/professionals", body: { data: team } }]);

  return renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: false, contactName: "Marta Ribeiro" }}>
      <ProfessionalsView usesCommission={false} currentUserEmail="recepcao@clinica.com" />
    </ClinicBillingProvider>,
    { permissions },
  );
}

describe("ProfessionalsView com a equipe recusada", () => {
  it.each([
    { caso: "clínica bloqueada", body: CLINIC_ACCESS_BLOCKED_BODY, shown: "O acesso da clínica está bloqueado", hidden: "Não conseguimos confirmar seu acesso" },
    { caso: "falta de permissão", body: FORBIDDEN_BODY, shown: "Não conseguimos confirmar seu acesso", hidden: "O acesso da clínica está bloqueado" },
  ])("por $caso mostra o aviso daquele motivo", async ({ body, shown, hidden }) => {
    mockFetch([{ path: "/api/proxy/api/v1/professionals", status: 403, body }]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: false, contactName: "Marta Ribeiro" }}>
        <ProfessionalsView usesCommission={false} currentUserEmail="recepcao@clinica.com" />
      </ClinicBillingProvider>,
    );

    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.queryByText(hidden)).not.toBeInTheDocument();
  });
});

describe("ProfessionalsView com a equipe carregada", () => {
  it("mostra a lupa da busca em neutral-500", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/professionals", body: { data: [professional()] } }]);

    const { container } = renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: false, contactName: "Marta Ribeiro" }}>
        <ProfessionalsView usesCommission={false} currentUserEmail="recepcao@clinica.com" />
      </ClinicBillingProvider>,
    );

    await screen.findByRole("searchbox", { name: "Buscar profissional" });
    expect(container.querySelector("svg.lucide-search")).toHaveClass("text-neutral-500");
  });
});

describe("ProfessionalsView com a equipe vazia", () => {
  it("sem professionals.manage mostra o primeiro uso com título neutro e sem botão de criar", async () => {
    renderTeam([]);

    expect(await screen.findByRole("heading", { level: 3, name: NEUTRAL_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo profissional" })).not.toBeInTheDocument();
  });

  it("com professionals.manage o botão do primeiro uso abre a gaveta de novo profissional", async () => {
    renderTeam([], ["professionals.manage"]);
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    const [, emptyStateButton] = screen.getAllByRole("button", { name: "Novo profissional" });
    await userEvent.click(emptyStateButton);

    expect(await screen.findByRole("dialog", { name: "Novo profissional" })).toBeInTheDocument();
  });
});

describe("ProfessionalsView sem resultado", () => {
  const searchbox = () => screen.getByRole("searchbox", { name: "Buscar profissional" });

  it("a aba sem ninguém cita o filtro, e Limpar filtros volta à aba Todos", async () => {
    renderTeam([professional({ name: "Ana", is_active: true })]);
    await screen.findByText("Ana");

    await userEvent.click(screen.getByRole("tab", { name: /Inativos/ }));

    expect(await screen.findByText("Nenhum profissional em “Inativos”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Todos/ })).toHaveAttribute("aria-selected", "true");
  });

  it("com aba e busca sem resultado, a mensagem cita o termo, e Limpar filtros zera a busca e volta à aba Todos", async () => {
    renderTeam([professional({ name: "Ana", is_active: true })]);
    await screen.findByText("Ana");

    await userEvent.click(screen.getByRole("tab", { name: /Inativos/ }));
    await userEvent.type(searchbox(), "Bia");

    expect(await screen.findByText("Nenhum profissional corresponde a “Bia”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(searchbox()).toHaveValue("");
    expect(screen.getByRole("tab", { name: /Todos/ })).toHaveAttribute("aria-selected", "true");
  });

  it("só com busca sem resultado na aba Todos, Limpar busca zera a busca", async () => {
    renderTeam([professional({ name: "Ana", is_active: true })]);
    await screen.findByText("Ana");

    await userEvent.type(searchbox(), "Bia");

    expect(await screen.findByText("Nenhum profissional corresponde a “Bia”.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Limpar filtros" })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(await screen.findByText("Ana")).toBeInTheDocument();
    expect(searchbox()).toHaveValue("");
  });
});
