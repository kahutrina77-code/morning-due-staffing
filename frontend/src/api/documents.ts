import { api } from "./client";
import type { DocumentItem, DocumentType, Page } from "./types";

export interface DocumentWithCaregiver extends DocumentItem {
  caregiver: { id: string; full_name: string };
}

export interface DocumentFields {
  doc_type: DocumentType;
  label: string | null;
  issued_on: string | null;
  expires_on: string | null;
}

export type DocumentChanges = Partial<DocumentFields> & { archived?: boolean };

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
const PAGE_SIZE = 25;

/** Friendly pre-check. The server decides from the file's content and is the real authority. */
export function checkUpload(file: { size: number; type: string }): string | null {
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "The file is larger than 10 MB.";
  if (file.type === "image/heic" || file.type === "image/heif") {
    return "HEIC photos aren't supported. Choose a JPEG or PNG instead.";
  }
  if (file.type && !ALLOWED_TYPES.includes(file.type)) {
    return "Only PDF, JPEG and PNG files are accepted.";
  }
  return null;
}

export function uploadDocument(caregiverId: string, fields: DocumentFields, file: File) {
  const form = new FormData();
  form.append("doc_type", fields.doc_type);
  if (fields.label) form.append("label", fields.label);
  if (fields.issued_on) form.append("issued_on", fields.issued_on);
  if (fields.expires_on) form.append("expires_on", fields.expires_on);
  form.append("file", file);
  return api<DocumentItem>(`/caregivers/${caregiverId}/documents`, { method: "POST", body: form });
}

export function listCaregiverDocuments(caregiverId: string, includeArchived: boolean) {
  const suffix = includeArchived ? "?include_archived=true" : "";
  return api<DocumentItem[]>(`/caregivers/${caregiverId}/documents${suffix}`);
}

export function getDocument(id: string) {
  return api<DocumentItem>(`/documents/${id}`);
}

export function updateDocument(id: string, body: DocumentChanges) {
  return api<DocumentItem>(`/documents/${id}`, { method: "PATCH", body });
}

export function purgeDocument(id: string) {
  return api<void>(`/documents/${id}`, { method: "DELETE" });
}

export function documentDownloadUrl(id: string): string {
  return `/api/v1/documents/${id}/download`;
}

export function expiringQueryString(withinDays: number, offset: number, limit = PAGE_SIZE): string {
  const params = new URLSearchParams();
  params.set("within_days", String(withinDays));
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return params.toString();
}

export function listExpiring(withinDays: number, offset: number) {
  return api<Page<DocumentWithCaregiver>>(
    `/documents/expiring?${expiringQueryString(withinDays, offset)}`,
  );
}