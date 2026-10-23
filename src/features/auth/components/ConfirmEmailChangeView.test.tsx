import { TextEncoder } from "util";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../tests/support/render";
import { ConfirmEmailChangeView } from "./ConfirmEmailChangeView";

Object.assign(globalThis, { TextEncoder });

let query = "";
jest.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(query),
  unstable_rethrow: () => {},
}));

jest.mock("../actions", () => ({ signOutAction: jest.fn() }));

describe("ConfirmEmailChangeView", () => {
  it.each([
    ["sem token", "", "Link inválido"],
    ["com token", "token=troca", "Confirmar troca de e-mail"],
  ])("%s o título da tela é o único h1", (_name, search, title) => {
    query = search;
    renderWithProviders(<ConfirmEmailChangeView />);

    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual([title]);
  });
});
