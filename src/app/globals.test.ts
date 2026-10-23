import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Calendar } from "lucide-react";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

function token(name: string): string {
  const match = new RegExp(`--color-${name}:\\s*([^;]+);`).exec(css);
  if (!match) throw new Error(`token --color-${name} ausente`);
  const value = match[1].trim();
  const alias = /^var\(--color-([\w-]+)\)$/.exec(value);
  return alias ? token(alias[1]) : value;
}

function mix(a: string, b: string, weightOfA: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(a, i) * weightOfA + channel(b, i) * (1 - weightOfA)).toString(16).padStart(2, "0"))
    .join("")}`;
}

function resolve(value: string): string {
  const alias = /^var\(--color-([\w-]+)\)$/.exec(value);
  if (alias) return token(alias[1]);
  const mixed = /^color-mix\(in srgb,\s*var\(--color-([\w-]+)\)\s+(\d+)%,\s*var\(--color-([\w-]+)\)\)$/.exec(value);
  if (mixed) return mix(token(mixed[1]), token(mixed[3]), Number(mixed[2]) / 100);
  throw new Error(`valor de cor não suportado: ${value}`);
}

function declaration(selector: string, property: string): string {
  const escaped = selector.replaceAll(/[.:[\]()*+?^$|]/g, (c) => `\\${c}`);
  const rule = new RegExp(`${escaped}\\s*[,{][^}]*`).exec(css);
  if (!rule) throw new Error(`regra ${selector} ausente`);
  const match = new RegExp(`(?:^|[;{\\s])${property}:\\s*([^;]+);`).exec(rule[0]);
  if (!match) throw new Error(`${property} ausente em ${selector}`);
  return match[1].trim();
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
    { caso: "texto da ação principal sobre a ação principal", fg: "action-foreground", bg: "action", min: 4.5 },
    { caso: "link de ação sobre o canvas", fg: "action", bg: "canvas", min: 4.5 },
    { caso: "ícone primary-800 sobre o tile blush", fg: "primary-800", bg: "blush", min: 3 },
    { caso: "ícone accent-800 sobre o tile accent-50", fg: "accent-800", bg: "accent-50", min: 3 },
    ...["scheduled", "confirmed", "in-progress", "completed", "cancelled", "no-show"].map((status) => ({
      caso: `texto do estado ${status} sobre o fundo do estado`,
      fg: `status-${status}-fg`,
      bg: `status-${status}-bg`,
      min: 4.5,
    })),
    ...["scheduled", "confirmed", "in-progress", "completed", "cancelled", "no-show"].map((status) => ({
      caso: `texto do estado ${status} sobre surface, na pílula do card tingido`,
      fg: `status-${status}-fg`,
      bg: "surface",
      min: 4.5,
    })),
    { caso: "ponto brand sobre o fundo do estado em atendimento", fg: "brand", bg: "status-in-progress-bg", min: 3 },
    { caso: "texto do cancelado sobre a listra da hachura", fg: "status-cancelled-fg", bg: "status-cancelled-hatch", min: 4.5 },
  ])("$caso atinge o mínimo AA", ({ fg, bg, min }) => {
    expect(contrast(token(fg), token(bg))).toBeGreaterThanOrEqual(min);
  });
});

describe("botão de avançar do tour", () => {
  const tourNext = ".driver-popover.lux-tour .driver-popover-next-btn";

  it("pinta o fundo com a ação principal, não com o rosé primary", () => {
    expect(resolve(declaration(tourNext, "background-color"))).toBe(token("action"));
    expect(resolve(declaration(tourNext, "color"))).toBe(token("action-foreground"));
  });

  it("mantém o texto com contraste AA sobre o fundo de hover e foco", () => {
    const text = resolve(declaration(tourNext, "color"));
    const hover = resolve(declaration(`${tourNext}:hover`, "background-color"));

    expect(hover).not.toBe(token("action"));
    expect(contrast(text, hover)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("escala tipográfica", () => {
  const utilities = [...css.matchAll(/@utility text-([\w-]+)\s*\{([^}]*)\}/g)].map(([, name, body]) => ({
    name,
    body,
  }));

  it("não tem tamanho de texto abaixo de 12px, nem no limite inferior do clamp", () => {
    const tooSmall = utilities.filter(({ body }) => {
      const size = /font-size:\s*([^;]+);/.exec(body);
      if (!size) return false;
      const pixels = [...size[1].matchAll(/(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
      return Math.min(...pixels) < 12;
    });

    expect(utilities.length).toBeGreaterThan(0);
    expect(tooSmall.map(({ name }) => name)).toEqual([]);
  });

  it("deixa o eyebrow como o único estilo em caixa-alta", () => {
    const uppercase = utilities.filter(({ body }) => /text-transform:\s*uppercase/.test(body));

    expect(uppercase.map(({ name }) => name)).toEqual(["eyebrow"]);
  });
});

describe("duração das animações de painel", () => {
  it.each([
    { caso: "gaveta", selector: '[data-slot="sheet-content"]', property: "animation-duration" },
    { caso: "overlay", selector: '[data-slot="overlay"]', property: "animation-duration" },
    { caso: "diálogo", selector: '[data-slot="dialog-content"]', property: "animation-duration" },
    { caso: "aba ativa", selector: '[data-slot="tabs-content"][data-state="active"]', property: "animation" },
  ])("a $caso lê a duração de um token --dur-* definido, sem milissegundos fixos", ({ selector, property }) => {
    const value = declaration(selector, property);
    const reference = /var\(--dur-([\w-]+)\)/.exec(value);

    expect(value).not.toMatch(/\d+m?s\b/);
    expect(reference).not.toBeNull();
    expect(css).toMatch(new RegExp(`--dur-${reference![1]}:\\s*\\d+ms;`));
  });
});

describe("traço dos ícones lucide", () => {
  it("o ícone lucide com o traço padrão passa a usar --icon-stroke, que vale 1.75", () => {
    const rule = /([^{}]*svg\.lucide[^{]*)\{([^}]*)\}/.exec(css);
    if (!rule) throw new Error("regra de svg.lucide ausente");
    const host = document.createElement("div");
    host.innerHTML = renderToStaticMarkup(createElement(Calendar));
    const icon = host.querySelector("svg")!;

    expect(icon.matches(rule[1].trim())).toBe(true);
    expect(rule[2]).toMatch(/stroke-width:\s*var\(--icon-stroke\)/);
    expect(css).toMatch(/--icon-stroke:\s*1\.75;/);
  });
});

describe("pulso do status em atendimento", () => {
  it("anima o ponto e para a animação com prefers-reduced-motion", () => {
    const utility = /@utility lux-pulse\s*\{([\s\S]*?)\n\}/.exec(css);
    if (!utility) throw new Error("utilitário lux-pulse ausente");

    expect(utility[1]).toMatch(/^\s*animation:\s*lux-pulse\b/m);
    expect(utility[1]).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*animation:\s*none;/);
  });
});
