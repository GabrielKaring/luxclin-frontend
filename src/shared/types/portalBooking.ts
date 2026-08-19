export interface PortalProcedure {
  id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price: string;
}


export interface PortalSlot {
  starts_at: string;
  professional: { id: string; name: string };
}
