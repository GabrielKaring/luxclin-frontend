export function currentPeriod(reference = new Date()): string {
  const month = String(reference.getMonth() + 1).padStart(2, "0");
  return `${reference.getFullYear()}-${month}`;
}
