export interface ClientNote {
  id: string;
  content: string;
  author: { id: string; name: string } | null;
  can_edit: boolean;
  created_at: string;
  updated_at: string;
}
