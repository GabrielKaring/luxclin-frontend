import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { MyPrivacyView } from "./MyPrivacyView";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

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
});
