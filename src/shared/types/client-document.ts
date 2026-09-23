export type ClientDocumentCategory = "consent" | "exam" | "prescription" | "other";

export interface ClientDocument {
  id: string;
  name: string;
  category: ClientDocumentCategory;
  category_label: string;
  mime_type: string;
  size: number;
  url: string;
  uploaded_by: { id: string; name: string } | null;
  can_delete: boolean;
  created_at: string;
}
