import { screen, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClinicReviewBanner } from "./ClinicReviewBanner";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

const REVIEW_FAILED = "Não foi possível verificar os agendamentos em revisão.";

function renderBanner() {
  return renderWithProviders(<ClinicReviewBanner />, {
    permissions: ["appointments.edit", "appointments.view-all"],
  });
}

describe("ClinicReviewBanner", () => {
  it("num erro do servidor avisa que não verificou os agendamentos em revisão e oferece tentar de novo", async () => {
    mockFetch([
      {
        path: "/api/proxy/api/v1/appointments?",
        status: 500,
        body: { error: true, code: "SERVER_ERROR", message: "Erro interno." },
      },
    ]);

    renderBanner();

    expect(await screen.findByText(REVIEW_FAILED, undefined, { timeout: 3_000 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
  });

  it("sem acesso à agenda não mostra aviso nenhum", async () => {
    mockFetch([
      {
        path: "/api/proxy/api/v1/appointments?",
        status: 403,
        body: { error: true, code: "FORBIDDEN", message: "Sem acesso." },
      },
    ]);

    const { client, container } = renderBanner();

    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(client.getQueryCache().getAll()[0]?.state.status).toBe("error");
    expect(container).toBeEmptyDOMElement();
  });
});
