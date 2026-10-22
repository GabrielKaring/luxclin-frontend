import { readFileSync } from "node:fs";
import { join } from "node:path";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`token --color-${name} ausente`);
  const value = match[1].trim();
  const alias = /^var\(--color-([\w-]+)\)$/.exec(value);
  return alias ? token(alias[1]) : value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("contraste dos tokens de cor", () => {
  it.each([
    { caso: "texto do botão destrutivo sobre o destrutivo", fg: "destructive-foreground", bg: "destructive", min: 4.5 },
    { caso: "ícone neutral-500 sobre o fundo branco", fg: "neutral-500", bg: "background", min: 3 },
    { caso: "ícone neutral-500 sobre o círculo neutral-100 do vazio", fg: "neutral-500", bg: "neutral-100", min: 3 },
  ])("$caso atinge o mínimo AA", ({ fg, bg, min }) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });
});
