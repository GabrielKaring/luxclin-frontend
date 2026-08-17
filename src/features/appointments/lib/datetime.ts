/** Horário "HH:mm" de um instante ISO 8601, no fuso local exibido na agenda. */
export function slotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Data "YYYY-MM-DD" de um instante ISO 8601, no mesmo fuso local de slotTime. */
export function slotDate(iso: string): string {
  return localDate(new Date(iso));
}

export function todayDate(): string {
  return localDate(new Date());
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00`);
  d.setDate(d.getDate() + days);
  return localDate(d);
}
