import { cn, initials } from "./utils";

describe("cn", () => {
  it.each([
    "text-hero",
    "text-display",
    "text-h1",
    "text-h3",
    "text-stat",
    "text-caption",
    "text-eyebrow",
    "text-quote",
    "text-lead",
  ])(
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

  it.each(["size-icon-sm", "size-icon-md", "size-icon-lg"])(
    "trata %s como tamanho: substitui outro tamanho e é substituído pelo tamanho do chamador",
    (token) => {
      expect(cn("size-4", token)).toBe(token);
      expect(cn(token, "size-5")).toBe("size-5");
    },
  );
});

describe("initials", () => {
  it.each([
    ["Ana Souza", "AS"],
    ["Maria Clara Souza", "MC"],
    ["Ana", "A"],
    ["érica lima".normalize("NFD"), "ÉL"],
    ["Ana\tSouza", "AS"],
    ["  ana   souza  ", "AS"],
    ["", ""],
  ])("de %j tira %j", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
