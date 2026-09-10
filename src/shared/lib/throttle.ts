export const DEFAULT_WAIT_SECONDS = 60;

export function parseRetryAfterSeconds(response: Response): number | undefined {
  const seconds = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
}

export function formatWait(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];

  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minuto" : "minutos"}`);
  if (seconds > 0) parts.push(`${seconds} ${seconds === 1 ? "segundo" : "segundos"}`);

  return parts.join(" e ");
}

export function waitMessage(totalSeconds: number): string {
  if (totalSeconds <= 0) return "Muitas requisições em pouco tempo. Você já pode tentar novamente.";

  return `Muitas requisições em pouco tempo. Aguarde ${formatWait(totalSeconds)} antes de tentar de novo.`;
}
