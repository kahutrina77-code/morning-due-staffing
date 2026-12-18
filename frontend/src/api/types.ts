export type Role = "owner" | "staff";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  totp_enabled: boolean;
  must_change_password: boolean;
  must_setup_mfa: boolean;
};


export interface Page<T> {
  items: T[];
  total: number;
}

export type Credential = "CNA" | "HCA" | "LPN" | "RN";
export type RecordStatus = "active" | "inactive";

export interface Caregiver {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  city: string;
  credential: Credential;
  experience_years: number;
  availability: string | null;
  status: RecordStatus;
  created_at: string;
}

export interface CaregiverInput {
  full_name: string;
  phone: string;
  email: string | null;
  city: string;
  credential: Credential;
  experience_years: number;
  availability: string | null;
}

export type PostingStatus =
  | "pending"
  | "interview"
  | "hired"
  | "declined"
  | "withdrawn"
  | "ended";

export interface PostingHistoryItem {
  id: string;
  caregiver: { id: string; full_name: string };
  facility: { id: string; name: string };
  submitter: { id: string; full_name: string } | null;
  status: PostingStatus;
  notes: string | null;
  sent_with_expired_documents: boolean;
  submitted_at: string;
  updated_at: string;
  sequence: number;
}

export type DocumentType =
  | "certification"
  | "background_check"
  | "tb_test"
  | "cpr_first_aid"
  | "training"
  | "identification"
  | "work_authorization"
  | "reference"
  | "other";

export type ExpiryStatus = "none" | "valid" | "expiring_soon" | "expired";

export interface DocumentItem {
  id: string;
  caregiver_id: string;
  doc_type: DocumentType;
  label: string | null;
  issued_on: string | null;
  expires_on: string | null;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  archived: boolean;
  archived_at: string | null;
  expiry_status: ExpiryStatus;
  uploaded_at: string;
}