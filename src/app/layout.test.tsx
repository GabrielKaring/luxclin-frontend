/** @jest-environment node */
import { renderToString } from "react-dom/server";
import RootLayout from "./layout";

const requestHeaders = new Headers();

// Só o leitor de headers da requisição; o x-nonce é o que o proxy injeta antes da renderização.
jest.mock("next/headers", () => ({
  headers: async () => requestHeaders,
}));

describe("layout raiz", () => {
  test("repassa ao script do tema o nonce que o proxy pôs na requisição", async () => {
    requestHeaders.set("x-nonce", "nonce-do-proxy");

    const html = renderToString(await RootLayout({ children: "conteúdo" }));

    expect(html).toMatch(/<script[^>]*nonce="nonce-do-proxy"/);
  });
});
