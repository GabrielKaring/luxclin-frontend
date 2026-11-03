import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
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
  it("mostra em toast a mensagem do servidor quando já existe pedido pendente do mesmo tipo", async () => {
    mockFetch([
      {
        method: "POST",
        path: "/api/proxy/api/v1/privacy/requests",
        status: 409,
        body: { code: "RESOURCE_CONFLICT", message: "A clínica já registrou uma exportação pendente para você." },
      },
      { path: "/api/proxy/api/v1/privacy/requests", body: { data: [] } },
    ]);
    const user = userEvent.setup();
    renderWithProviders(<MyPrivacyView />);

    const button = await screen.findByRole("button", { name: "Solicitar exportação" });
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("A clínica já registrou uma exportação pendente para você."),
    );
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
