export interface Patient {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  birth_date?: string;
  cpf?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}
