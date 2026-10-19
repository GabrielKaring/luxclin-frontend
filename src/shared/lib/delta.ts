export interface Delta {
  label: string;
  dir: "up" | "down";
}

const MINUS_SIGN = "−";

function signOf(value: number): string {
  if (value > 0) return "+";
  if (value < 0) return MINUS_SIGN;

  return "";
}

export function deltaOf(value: number, magnitude: string): Delta | undefined {
  if (value === 0) return undefined;

  return {
    label: `${signOf(value)}${magnitude}`,
    dir: value < 0 ? "down" : "up",
  };
}
