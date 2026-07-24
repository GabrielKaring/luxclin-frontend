/** Configurações da clínica expostas por `GET/PUT /api/v1/clinic/settings`. */
export interface ClinicSettings {
  id: string;
  timezone: string;
  /** `H:i` (sem os segundos que o Postgres devolve). */
  opening_time: string;
  /** `H:i`. */
  closing_time: string;
}
