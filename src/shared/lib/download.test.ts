import { filenameFromDisposition } from "./download";

describe("filenameFromDisposition", () => {
  test("lê filename, decodifica filename* em UTF-8 e cai no padrão sem cabeçalho", () => {
    expect(filenameFromDisposition('attachment; filename="financeiro-2026-10.csv"', "export.csv")).toBe(
      "financeiro-2026-10.csv",
    );
    expect(filenameFromDisposition("attachment; filename*=UTF-8''relat%C3%B3rio.pdf", "export.pdf")).toBe(
      "relatório.pdf",
    );
    expect(filenameFromDisposition(null, "export.csv")).toBe("export.csv");
    expect(filenameFromDisposition("attachment", "export.csv")).toBe("export.csv");
  });

  test("devolve o nome cru quando o percent-encoding de filename* está quebrado", () => {
    expect(filenameFromDisposition("attachment; filename*=UTF-8''a%E0%A4%A.pdf", "export.pdf")).toBe(
      "a%E0%A4%A.pdf",
    );
  });
});
