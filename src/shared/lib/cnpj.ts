export function formatCnpj(value: string): string {
  const normalized = value.replace(/[^0-9A-Za-z]/g, "").toUpperCase();

  if (!/^[0-9A-Z]{12}\d{2}$/.test(normalized)) return value;

  return normalized.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
}
