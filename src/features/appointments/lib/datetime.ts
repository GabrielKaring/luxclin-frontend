/** Horário "HH:mm" de um instante ISO 8601, no fuso local exibido na agenda. */
export function slotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Data "YYYY-MM-DD" de um instante ISO 8601, no mesmo fuso local de slotTime. */
export function slotDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
