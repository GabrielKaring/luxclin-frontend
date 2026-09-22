export type ClientAlertType = "allergy" | "caution";

export interface ClientAlert {
  id: string;
  type: ClientAlertType;
  label: string;
  description: string;
  created_at: string;
}
