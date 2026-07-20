export type PrivacyRequestType = "export" | "deletion";

export type PrivacyRequestStatus = "pending" | "completed";

export interface PrivacyRequest {
  id: string;
  client_id: string;
  type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  executed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PrivacyRequestList {
  data: PrivacyRequest[];
}
