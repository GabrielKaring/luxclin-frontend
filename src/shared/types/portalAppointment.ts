import type { Appointment } from "./appointment";

export interface PortalAppointment {
  id: string;
  status: Appointment["status"];
  starts_at: string;
  ends_at: string | null;
  price: string | null;
  procedure: PortalAppointmentProcedure | null;
  professional: PortalAppointmentProfessional | null;
}

export interface PortalAppointmentProcedure {
  id: string;
  name: string;
  duration_minutes: number | null;
}

export interface PortalAppointmentProfessional {
  id: string;
  name: string;
}
