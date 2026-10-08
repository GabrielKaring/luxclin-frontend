import { greetingFor } from "./header";

afterEach(() => {
  jest.useRealTimers();
});

function at(iso: string): void {
  jest.useFakeTimers().setSystemTime(new Date(iso));
}

describe("greetingFor", () => {
  test("cumprimenta pela hora da clínica, com meio-dia e 18h como fronteiras, usando só o primeiro nome", () => {
    at("2026-10-08T14:59:00Z");
    expect(greetingFor("  Ana Paula ", "America/Sao_Paulo")).toBe("Bom dia, Ana");

    at("2026-10-08T15:00:00Z");
    expect(greetingFor("Ana", "America/Sao_Paulo")).toBe("Boa tarde, Ana");

    at("2026-10-08T21:00:00Z");
    expect(greetingFor(undefined, "America/Sao_Paulo")).toBe("Boa noite");
  });
});
