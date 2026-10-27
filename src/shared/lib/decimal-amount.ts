const DECIMAL_AMOUNT = /^\d+(\.\d+)?$/;

export function decimalAmount(value: unknown): number | null {
  if (typeof value !== "string" || !DECIMAL_AMOUNT.test(value)) return null;

  const amount = Number(value);

  return Number.isFinite(amount) ? amount : null;
}
