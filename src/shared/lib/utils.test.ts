import { cn } from "./utils";

describe("cn", () => {
  it.each(["text-eyebrow", "text-quote", "text-lead"])(
    "trata %s como tamanho de texto: convive com a cor e substitui outro tamanho",
    (token) => {
      expect(cn(token, "text-neutral-600")).toBe(`${token} text-neutral-600`);
      expect(cn("text-sm", token)).toBe(token);
    },
  );

  it.each(["rounded-control", "rounded-card", "rounded-panel", "rounded-pill"])(
    "trata %s como raio: substitui outro raio e é substituído pelo raio do chamador",
    (token) => {
      expect(cn("rounded-lg", token)).toBe(token);
      expect(cn(token, "rounded-none")).toBe("rounded-none");
    },
  );

  it.each(["shadow-card", "shadow-raised", "shadow-print"])(
    "trata %s como tamanho de sombra: convive com a cor da sombra e substitui outro tamanho",
    (token) => {
      expect(cn(token, "shadow-black/5")).toBe(`${token} shadow-black/5`);
      expect(cn("shadow-sm", token)).toBe(token);
    },
  );
});
