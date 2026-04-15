export interface Transaction {
  id: string;
  type: "income" | "expense";
  amount: number;
  description: string;
  category?: string;
  date: string;
  created_at: string;
  updated_at: string;
}

export interface Commission {
  id: string;
  professional_id: string;
  appointment_id: string;
  amount: number;
  percentage: number;
  status: "pending" | "paid";
  paid_at?: string;
}
