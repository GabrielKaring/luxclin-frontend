export const DEFAULT_WAIT_SECONDS = 60;

function parseRetryAfterHeader(value: string | null): number | undefined {
  const seconds = Number.parseInt(value ?? "", 10);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
}

export function parseRetryAfterSeconds(response: Response): number | undefined {
  return parseRetryAfterHeader(response.headers.get("Retry-After"));
}

export function formatWait(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];

  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minuto" : "minutos"}`);
  if (seconds > 0) parts.push(`${seconds} ${seconds === 1 ? "segundo" : "segundos"}`);

  return parts.join(" e ");
}

export function retryAfterHeaderOrDefault(value: string | null): number {
  return parseRetryAfterHeader(value) ?? DEFAULT_WAIT_SECONDS;
}

export function retryAfterOrDefault(response: Response): number {
  return retryAfterHeaderOrDefault(response.headers.get("Retry-After"));
}

export function waitSuffix(totalSeconds: number): string {
  return `Aguarde ${formatWait(totalSeconds)} antes de tentar de novo.`;
}

export function waitMessage(totalSeconds: number): string {
  return `Muitas requisições em pouco tempo. ${waitSuffix(totalSeconds)}`;
}
