export type ClientExportStatus = "pending" | "processing" | "ready" | "failed" | "expired";

export interface ClientExport {
  id: string;
  status: ClientExportStatus;
  row_count: number | null;
  created_at: string | null;
  expires_at: string;
  download_url: string | null;
}
