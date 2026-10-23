const GLYPH_EM: Record<string, number> = {
  ".": 0.29,
  ",": 0.27,
  " ": 0.15,
  "\u00a0": 0.15,
  R: 0.62,
  $: 0.62,
  "%": 0.97,
  "\u2014": 0.9,
  "\u2212": 0.6,
  "+": 0.6,
};

const DIGIT_EM = 0.57;
const OTHER_GLYPH_EM = 0.75;
const SAFETY = 1.06;

function glyphEm(glyph: string): number {
  if (glyph >= "0" && glyph <= "9") return DIGIT_EM;

  return GLYPH_EM[glyph] ?? OTHER_GLYPH_EM;
}

export function statWidthEm(text: string): number {
  return Array.from(text).reduce((width, glyph) => width + glyphEm(glyph), 0) * SAFETY;
}

export function statFit(text: string): string | undefined {
  const em = statWidthEm(text);

  return em === 0 ? undefined : `${(100 / em).toFixed(2)}cqi`;
}
