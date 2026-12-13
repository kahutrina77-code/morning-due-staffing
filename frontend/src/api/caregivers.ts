import { api } from "./client";
import type {
  Caregiver,
  CaregiverInput,
  DocumentItem,
  Page,
  PostingHistoryItem,
  RecordStatus,
} from "./types";

export interface CaregiverFilters {
  q: string;
  credential: string;
  status: string;
}

export type CaregiverChanges = Partial<CaregiverInput> & { status?: RecordStatus };

const PAGE_SIZE = 25;

export function caregiversQueryString(filters: CaregiverFilters, offset: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.credential) params.set("credential", filters.credential);
  if (filters.status) params.set("status", filters.status);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  return params.toString();
}

export function listCaregivers(filters: CaregiverFilters, offset: number) {
  return api<Page<Caregiver>>(`/caregivers?${caregiversQueryString(filters, offset)}`);
}

export function getCaregiver(id: string) {
  return api<Caregiver>(`/caregivers/${id}`);
}

export function createCaregiver(body: CaregiverInput) {
  return api<Caregiver>("/caregivers", { method: "POST", body });
}

export function updateCaregiver(id: string, body: CaregiverChanges) {
  return api<Caregiver>(`/caregivers/${id}`, { method: "PATCH", body });
}

export function getCaregiverPostings(id: string) {
  return api<PostingHistoryItem[]>(`/caregivers/${id}/postings`);
}

export function getCaregiverDocuments(id: string) {
  return api<DocumentItem[]>(`/caregivers/${id}/documents`);
}