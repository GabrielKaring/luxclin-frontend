import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { MyPrivacyView } from "./MyPrivacyView";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const COMPLETED_REQUEST = {
  client_id: "c1",
  status: "completed",
  executed_by: "u1",
  executed_by_name: "Recepção",
  executed_at: "2026-10-02T12:00:00Z",
  created_at: "2026-10-01T12:00:00Z",
  updated_at: "2026-10-02T12:00:00Z",
};

describe("MyPrivacyView", () => {
  it.each([
    {
      caso: "a mensagem do servidor",
      message: "A clínica já registrou uma exportação pendente para você.",
      mensagem: "A clínica já registrou uma exportação pendente para você.",
    },
    { caso: "o texto padrão quando o servidor manda o motivo vazio", message: "", mensagem: "Erro ao registrar a solicitação." },
  ])("mostra em toast $caso quando já existe pedido pendente do mesmo tipo", async ({ message, mensagem }) => {
    mockFetch([
      {
        method: "POST",
        path: "/api/proxy/api/v1/privacy/requests",
        status: 409,
        body: { code: "RESOURCE_CONFLICT", message },
      },
      { path: "/api/proxy/api/v1/privacy/requests", body: { data: [] } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    const button = await screen.findByRole("button", { name: "Solicitar exportação" });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(mensagem));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("com a clínica bloqueada avisa que o portal está indisponível, sem a mensagem do servidor", async () => {
    mockFetch([
      {
        method: "POST",
        path: "/api/proxy/api/v1/privacy/requests",
        status: 403,
        body: { error: true, code: "CLINIC_ACCESS_BLOCKED", message: "O acesso da clínica está bloqueado.", status: "blocked" },
      },
      { path: "/api/proxy/api/v1/privacy/requests", body: { data: [] } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    const button = await screen.findByRole("button", { name: "Solicitar exportação" });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Portal indisponível no momento. Fale com a clínica."));
    expect(toast.error).not.toHaveBeenCalledWith("O acesso da clínica está bloqueado.");
  });

  it("mostra Solicitando... no botão de exportação só enquanto o pedido pendente é de exportação", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/privacy/requests", body: { data: [] } }]);
    holdRequests("POST");
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    const deletion = await screen.findByRole("button", { name: "Solicitar exclusão" });
    await waitFor(() => expect(deletion).toBeEnabled());
    await user.click(deletion);
    const dialog = await screen.findByRole("dialog", { name: "Solicitar exclusão dos seus dados" });
    await user.type(within(dialog).getByLabelText("Confirmação"), "EXCLUIR");
    await user.click(within(dialog).getByRole("button", { name: "Solicitar exclusão" }));

    expect(await within(dialog).findByRole("button", { name: "Enviando..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Solicitar exportação", hidden: true })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Solicitando...", hidden: true })).not.toBeInTheDocument();
  });

  it("troca Solicitar exportação por Solicitando... desabilitado enquanto a exportação é enviada", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/privacy/requests", body: { data: [] } }]);
    holdRequests("POST");
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    const button = await screen.findByRole("button", { name: "Solicitar exportação" });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    expect(await screen.findByRole("button", { name: "Solicitando..." })).toBeDisabled();
  });

  it("fala com o paciente em segunda pessoa no título, na lista, nos tipos e na confirmação de exclusão", async () => {
    mockFetch([
      {
        path: "/api/proxy/api/v1/privacy/requests",
        body: {
          data: [
            { ...COMPLETED_REQUEST, id: "r1", type: "export" },
            { ...COMPLETED_REQUEST, id: "r2", type: "deletion" },
          ],
        },
      },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    expect(screen.getByRole("heading", { level: 1, name: "Privacidade / Seus dados" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Suas solicitações" })).toBeInTheDocument();
    expect(await screen.findByText("Exportação dos seus dados")).toBeInTheDocument();
    expect(screen.getByText("Exclusão dos seus dados")).toBeInTheDocument();

    const button = screen.getByRole("button", { name: "Solicitar exclusão" });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    expect(await screen.findByRole("dialog", { name: "Solicitar exclusão dos seus dados" })).toBeInTheDocument();
  });
});
