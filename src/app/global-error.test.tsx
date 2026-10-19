import * as Sentry from "@sentry/nextjs";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import GlobalError from "./global-error";

jest.mock("@sentry/nextjs", () => ({
  captureException: jest.fn(),
}));

function renderAsDocument(ui: ReactElement) {
  return render(ui, { container: document });
}

beforeEach(() => {
  jest.mocked(Sentry.captureException).mockClear();
});

describe("GlobalError", () => {
  test("mostra a tela de erro do produto e reporta o erro ao Sentry", () => {
    const error = new Error("quebrou no layout");

    renderAsDocument(<GlobalError error={error} reset={jest.fn()} />);

    expect(screen.getByText("Algo deu errado")).toBeInTheDocument();
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledWith(error);
  });

  test("Tentar novamente chama reset", async () => {
    const reset = jest.fn();

    renderAsDocument(<GlobalError error={new Error("quebrou no layout")} reset={reset} />);
    await userEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
