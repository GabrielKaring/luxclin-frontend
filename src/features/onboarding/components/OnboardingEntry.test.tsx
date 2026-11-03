import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OnboardingEntry } from "./OnboardingEntry";

const mockReplace = jest.fn();
const mockStartSession = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: jest.fn(), push: jest.fn(), replace: mockReplace }),
}));

jest.mock("../actions", () => ({
  startOnboardingSessionAction: (token: string) => mockStartSession(token),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockStartSession.mockReturnValue(new Promise(() => {}));
});

describe("entrada do onboarding pelo link do convite", () => {
  it("enquanto valida o convite mostra o texto de carregamento com o indicador girando só sem preferência de movimento reduzido", () => {
    render(<OnboardingEntry token="convite" />);

    const loading = screen.getByText("Validando seu convite...");
    const spinner = loading.parentElement?.querySelector("svg");

    expect(spinner).toHaveClass("motion-safe:animate-spin");
    expect(spinner).not.toHaveClass("animate-spin");
  });

  it("quando a validação do convite falha sem resposta mostra o erro em vez do carregamento e tentar de novo refaz a validação", async () => {
    mockStartSession
      .mockRejectedValueOnce(new Error("An unexpected response was received from the server."))
      .mockResolvedValueOnce({ status: "ok" });
    const user = userEvent.setup();
    render(<OnboardingEntry token="convite" />);

    expect(await screen.findByText("Não foi possível abrir seu convite")).toBeInTheDocument();
    expect(screen.queryByText("Validando seu convite...")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/onboarding"));
    expect(mockStartSession).toHaveBeenCalledTimes(2);
    expect(mockStartSession).toHaveBeenLastCalledWith("convite");
  });
});
