import { cn } from "./utils";

describe("cn", () => {
  it.each(["text-eyebrow", "text-quote", "text-lead"])(
    "trata %s como tamanho de texto: convive com a cor e substitui outro tamanho",
    (token) => {
      expect(cn(token, "text-neutral-600")).toBe(`${token} text-neutral-600`);
      expect(cn("text-sm", token)).toBe(token);
    },
  );
});
