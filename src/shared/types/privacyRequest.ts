export type PrivacyRequestType = "export" | "deletion";

export type PrivacyRequestStatus = "pending" | "completed";

export type PrivacyRequestOrigin = "subject" | "clinic";

export type PrivacyRequestChannel = "in_person" | "phone" | "email" | "whatsapp" | "other";

export interface PrivacyRequest {
  id: string;
  client_id: string;
  type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  executed_by: string | null;
  executed_by_name: string | null;
  executed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrivacyRequestList {
  data: PrivacyRequest[];
}

export interface ClinicPrivacyRequest extends PrivacyRequest {
  origin: PrivacyRequestOrigin;
  registered_by: string | null;
  registered_by_name: string | null;
  channel: PrivacyRequestChannel | null;
  notes: string | null;
}

export interface ClinicPrivacyRequestList {
  data: ClinicPrivacyRequest[];
}
