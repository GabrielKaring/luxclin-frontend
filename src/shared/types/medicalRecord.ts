export type PhotoType = "before" | "after";

export type MedicalRecordStatus = "draft" | "finalized";

export interface RecordPhoto {
  id: string;
  type: PhotoType;
  url: string;
  thumbnail_url: string;
  created_at: string;
}

export interface RecordAddendum {
  id: string;
  clinical_record_id: string;
  author_id: string;
  author_name?: string | null;
  notes: string;
  created_at: string;
}

export interface MedicalRecord {
  id: string;
  appointment_id: string;
  client_id: string;
  professional_id: string;
  notes: string | null;
  skin_observations: string[];
  applied_products: string[];
  status: MedicalRecordStatus;
  finalized_at: string | null;
  photos: RecordPhoto[];
  addenda: RecordAddendum[];
  created_at: string;
  updated_at: string;
}

export interface FinalizedCommission {
  professional: { id: string; name: string };
  amount: string | null;
}

export interface FinalizedRecord extends MedicalRecord {
  commission: FinalizedCommission | null;
}

export interface ComparisonSession {
  id: string;
  date: string;
  procedure_name: string | null;
  professional_name: string | null;
  before_photos: RecordPhoto[];
  after_photos: RecordPhoto[];
}

export interface SessionComparison {
  session_a: ComparisonSession;
  session_b: ComparisonSession;
}

export interface AppliedProduct {
  name: string;
  uses: number;
}

export interface TimelineEntry {
  id: string;
  appointment_id: string;
  date: string;
  procedure_name: string | null;
  professional_name: string | null;
  notes_summary: string | null;
  notes: string | null;
  skin_observations: string[];
  applied_products: string[];
  status: MedicalRecordStatus;
  can_add_photos?: boolean;
  photos?: RecordPhoto[];
  addenda?: RecordAddendum[];
}
