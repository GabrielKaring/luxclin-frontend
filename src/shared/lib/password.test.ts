/** @jest-environment node */
import { PASSWORD_MESSAGES, passwordSchema } from "./password";

function errorsOf(value: string): string[] {
  const result = passwordSchema.safeParse(value);

  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("passwordSchema", () => {
  test("aceita oito caracteres com maiúscula, minúscula, número e símbolo", () => {
    expect(errorsOf("Aa1!aaaa")).toEqual([]);
  });

  test.each([
    ["menos de oito caracteres", "Aa1!aaa", PASSWORD_MESSAGES.min],
    ["sem maiúscula", "aa1!aaaa", PASSWORD_MESSAGES.mixed],
    ["sem minúscula", "AA1!AAAA", PASSWORD_MESSAGES.mixed],
    ["sem número", "Aab!aaaa", PASSWORD_MESSAGES.numbers],
    ["sem símbolo", "Aa1aaaaa", PASSWORD_MESSAGES.symbols],
  ])("recusa senha %s com a mensagem daquela exigência", (_regra, value, message) => {
    expect(errorsOf(value)).toEqual([message]);
  });

  test("limita a 72 bytes e não a 72 caracteres", () => {
    const accented = `Aa1!${"é".repeat(35)}`;

    expect([...accented].length).toBeLessThan(72);
    expect(errorsOf(accented)).toEqual([PASSWORD_MESSAGES.maxBytes]);
    expect(errorsOf(`Aa1!${"a".repeat(68)}`)).toEqual([]);
  });
});
