import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { ClinicPrivacyRequest } from "@/shared/types/privacyRequest";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PrivacyRequestsSection } from "./PrivacyRequestsSection";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const REQUESTS_PATH = "/api/proxy/api/v1/privacy/requests/clients/c1";

function privacyRequest(overrides: Partial<ClinicPrivacyRequest> = {}): ClinicPrivacyRequest {
  return {
    id: "r1",
    client_id: "c1",
    type: "export",
    status: "pending",
    created_at: "2026-10-05T15:00:00Z",
    updated_at: "2026-10-05T15:00:00Z",
    executed_at: null,
    executed_by: null,
    executed_by_name: null,
    origin: "subject",
    registered_by: null,
    registered_by_name: null,
    channel: null,
    notes: null,
    ...overrides,
  };
}

function serve(list: ClinicPrivacyRequest[], post?: Omit<FakeRoute, "path" | "method">) {
  const listRoute: FakeRoute = { path: REQUESTS_PATH, body: { data: list } };
  const routes: FakeRoute[] = [listRoute];
  if (post) routes.unshift({ method: "POST", path: REQUESTS_PATH, ...post });
  mockFetch(routes);
  return listRoute;
}

function postBodies() {
  return jest
    .mocked(globalThis.fetch)
    .mock.calls.filter(([, init]) => init?.method === "POST")
    .map(([url, init]) => ({ url: String(url), body: JSON.parse(String(init?.body)) }));
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  const button = await screen.findByRole("button", { name: "Registrar solicitação do paciente" });
  await waitFor(() => expect(button).toBeEnabled());
  await user.click(button);
  return screen.findByRole("dialog", { name: "Registrar solicitação do paciente" });
}

async function fillAndSubmit(
  user: ReturnType<typeof userEvent.setup>,
  dialog: HTMLElement,
  { type, channel, notes }: { type?: string; channel?: string; notes?: string },
) {
  if (type) await user.selectOptions(within(dialog).getByLabelText("Tipo de solicitação"), type);
  if (channel) await user.selectOptions(within(dialog).getByLabelText("Canal do pedido"), channel);
  if (notes) {
    await user.click(within(dialog).getByLabelText("Observação (opcional)"));
    await user.paste(notes);
  }
  await user.click(within(dialog).getByRole("button", { name: "Registrar solicitação" }));
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("PrivacyRequestsSection", () => {
  it("mostra de onde veio cada pedido: titular, clínica com autor e canal, e clínica sem autor", async () => {
    serve([
      privacyRequest({ id: "r1", created_at: "2026-10-05T15:00:00Z" }),
      privacyRequest({
        id: "r2",
        type: "deletion",
        origin: "clinic",
        registered_by: "u1",
        registered_by_name: "Carla Souza",
        channel: "phone",
        notes: "Pediu por telefone na recepção",
        created_at: "2026-10-07T15:00:00Z",
      }),
      privacyRequest({
        id: "r3",
        status: "completed",
        origin: "clinic",
        channel: "whatsapp",
        created_at: "2026-10-08T15:00:00Z",
        executed_at: "2026-10-09T15:00:00Z",
        executed_by_name: "Bruna",
      }),
    ]);

    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    expect(await screen.findByText("Solicitado pelo titular em 05/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Registrada por Carla Souza (Telefone) em 07/10/2026")).toBeInTheDocument();
    expect(screen.getByText("Pediu por telefone na recepção")).toBeInTheDocument();
    expect(
      screen.getByText("Registrada (WhatsApp) em 08/10/2026 · Executada em 09/10/2026 por Bruna"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Exportação (portabilidade) e exclusão (anonimização), solicitadas pelo titular ou registradas pela clínica.",
      ),
    ).toBeInTheDocument();
  });

  it("explica que nenhum pedido foi registrado quando a lista vem vazia", async () => {
    serve([]);

    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    expect(
      await screen.findByText("Nenhuma solicitação foi registrada para este paciente."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar solicitação do paciente" })).toBeEnabled();
  });

  it("registra o pedido do paciente com observação vazia como null, fecha o diálogo e recarrega a lista", async () => {
    const listRoute = serve([], { status: 201, body: { data: privacyRequest({ origin: "clinic" }) } });
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);
    listRoute.body = {
      data: [
        privacyRequest({
          type: "deletion",
          origin: "clinic",
          registered_by_name: "Carla Souza",
          channel: "in_person",
        }),
      ],
    };
    await fillAndSubmit(user, dialog, { type: "deletion", channel: "in_person" });

    expect(
      await screen.findByText("Registrada por Carla Souza (Presencial) em 05/10/2026"),
    ).toBeInTheDocument();
    expect(postBodies()).toEqual([
      {
        url: REQUESTS_PATH,
        body: { type: "deletion", channel: "in_person", notes: null },
      },
    ]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it.each([
    {
      caso: "sem canal",
      input: {},
      campo: "Canal do pedido",
      erro: "Escolha o canal pelo qual o paciente fez o pedido.",
    },
    {
      caso: "com observação de 501 caracteres",
      input: { channel: "email", notes: "a".repeat(501) },
      campo: "Observação (opcional)",
      erro: "A observação deve ter no máximo 500 caracteres.",
    },
  ])("não envia o registro $caso e anuncia o erro como descrição do campo inválido", async ({ input, campo, erro }) => {
    serve([]);
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);
    await fillAndSubmit(user, dialog, input);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(erro);
    expect(within(dialog).getByLabelText(campo)).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText(campo)).toHaveAccessibleDescription(erro);
    expect(postBodies()).toEqual([]);
  });

  it("aceita observação de exatamente 500 caracteres", async () => {
    serve([], { status: 201, body: { data: privacyRequest({ origin: "clinic" }) } });
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);
    await fillAndSubmit(user, dialog, { channel: "other", notes: "a".repeat(500) });

    await waitFor(() => expect(postBodies()).toHaveLength(1));
    expect(postBodies()[0].body).toEqual({ type: "export", channel: "other", notes: "a".repeat(500) });
  });

  it("desabilita no diálogo só o tipo que já tem pedido pendente, sem contar o concluído", async () => {
    serve([
      privacyRequest({ id: "r1", type: "export", status: "pending" }),
      privacyRequest({ id: "r2", type: "deletion", status: "completed" }),
    ]);
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);

    expect(within(dialog).getByRole("option", { name: "Exportação" })).toBeDisabled();
    expect(within(dialog).getByRole("option", { name: "Exclusão" })).toBeEnabled();
    expect(within(dialog).getByLabelText("Tipo de solicitação")).toHaveValue("deletion");
  });

  it("desabilita o registro quando exportação e exclusão já estão pendentes", async () => {
    serve([
      privacyRequest({ id: "r1", type: "export" }),
      privacyRequest({ id: "r2", type: "deletion", origin: "clinic", channel: "email" }),
    ]);

    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    expect(await screen.findByText("Solicitado pelo titular em 05/10/2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Registrar solicitação do paciente" })).toBeDisabled();
  });

  it("desabilita o registro enquanto a lista carrega e quando ela falha", async () => {
    mockFetch([{ path: REQUESTS_PATH, status: 500, body: { code: "SERVER_ERROR" } }]);

    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const button = screen.getByRole("button", { name: "Registrar solicitação do paciente" });
    expect(button).toBeDisabled();
    expect(
      await screen.findByText("Não foi possível carregar as solicitações de privacidade"),
    ).toBeInTheDocument();
    expect(button).toBeDisabled();
  });

  it.each([
    {
      caso: "409 mostra a mensagem do servidor",
      post: { status: 409, body: { code: "RESOURCE_CONFLICT", message: "Já existe uma exportação pendente." } },
      mensagem: "Já existe uma exportação pendente.",
    },
    {
      caso: "500 mostra a mensagem genérica",
      post: { status: 500, body: { code: "SERVER_ERROR", message: "SQLSTATE[23000]" } },
      mensagem: "Não foi possível registrar a solicitação.",
    },
  ])("no erro de registro, $caso em toast e mantém o diálogo aberto", async ({ post, mensagem }) => {
    serve([], post);
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);
    await fillAndSubmit(user, dialog, { channel: "phone" });

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(mensagem));
    expect(screen.getByRole("dialog", { name: "Registrar solicitação do paciente" })).toBeInTheDocument();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("no 422 descreve cada campo recusado pela mensagem do servidor e deixa o aceito sem descrição, sem toast", async () => {
    serve([], {
      status: 422,
      body: {
        code: "VALIDATION_ERROR",
        details: {
          type: ["Tipo de solicitação indisponível."],
          notes: ["A observação contém caracteres inválidos."],
        },
      },
    });
    const user = userEvent.setup();
    renderWithProviders(<PrivacyRequestsSection patientId="c1" />);

    const dialog = await openDialog(user);
    await fillAndSubmit(user, dialog, { channel: "phone", notes: "texto" });

    const alerts = await within(dialog).findAllByRole("alert");
    const type = within(dialog).getByLabelText("Tipo de solicitação");
    const notes = within(dialog).getByLabelText("Observação (opcional)");
    const channel = within(dialog).getByLabelText("Canal do pedido");

    expect(alerts.map((alert) => alert.textContent)).toEqual([
      "Tipo de solicitação indisponível.",
      "A observação contém caracteres inválidos.",
    ]);
    expect(type).toHaveAttribute("aria-invalid", "true");
    expect(type).toHaveAccessibleDescription("Tipo de solicitação indisponível.");
    expect(notes).toHaveAttribute("aria-invalid", "true");
    expect(notes).toHaveAccessibleDescription("A observação contém caracteres inválidos.");
    expect(channel).not.toHaveAttribute("aria-invalid");
    expect(channel).not.toHaveAttribute("aria-describedby");
    expect(toast.error).not.toHaveBeenCalled();
  });
});
