import { ApiError } from "../api/client";
import type { DocumentType, PostingStatus } from "../api/types";

export interface PostingSummary {
  id: string;
  status: PostingStatus;
  submitted_at: string;
  submitted_by: string | null;
}

export interface ExpiredDocument {
  id: string;
  doc_type: DocumentType;
  label: string | null;
  expires_on: string;
  days_expired: number;
}

export type PostingConflict =
  | { kind: "open"; message: string; posting: PostingSummary | null }
  | { kind: "resubmission"; message: string; previous: PostingSummary[] }
  | { kind: "expired"; message: string; documents: ExpiredDocument[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asList<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Returns the conflict a failed submission describes, or null for any other error. */
export function parsePostingConflict(error: unknown): PostingConflict | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null;

  const detail = error.detail;
  if (!isRecord(detail) || typeof detail.code !== "string") return null;
  const message = typeof detail.message === "string" ? detail.message : error.message;

  if (detail.code === "open_posting_exists") {
    return {
      kind: "open",
      message,
      posting: isRecord(detail.posting) ? (detail.posting as unknown as PostingSummary) : null,
    };
  }
  if (detail.code === "resubmission_requires_confirmation") {
    return { kind: "resubmission", message, previous: asList<PostingSummary>(detail.previous_postings) };
  }
  if (detail.code === "expired_documents_require_confirmation") {
    return { kind: "expired", message, documents: asList<ExpiredDocument>(detail.expired_documents) };
  }
  return null;
}