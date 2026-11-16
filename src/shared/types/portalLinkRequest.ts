import type { PaginationMeta } from "./client";

export type PortalLinkRequestStatus = "pending" | "approved" | "rejected";

export interface PortalLinkRequest {
  id: string;
  status: PortalLinkRequestStatus;
  name: string;
  email: string;
  phone: string | null;
  client: { id: string; name: string; cpf: string };
  created_at: string;
  decided_at: string | null;
  decided_by_name: string | null;
}

export interface PaginatedPortalLinkRequests {
  data: PortalLinkRequest[];
  meta: PaginationMeta;
}
