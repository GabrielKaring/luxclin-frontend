import { viewport } from "./layout";
import * as rootLayout from "../layout";

jest.mock("../../shared/lib/require-session", () => ({ requireSession: jest.fn() }));

jest.mock("../../features/auth/actions", () => ({ signOutAction: jest.fn() }));

describe("viewport do portal do cliente", () => {
  it("o portal ocupa a tela inteira do iPhone e o layout raiz não impõe isso ao painel e às telas públicas", () => {
    expect(viewport).toEqual({ viewportFit: "cover" });
    expect(rootLayout).not.toHaveProperty("viewport");
    expect(rootLayout).not.toHaveProperty("generateViewport");
  });
});
