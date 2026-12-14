import { api } from "./client";
import type { Page, PostingStatus } from "./types";

export interface PostingItem {
  id: string;
  caregiver: { id: string; full_name: string };
  facility: { id: string; name: string };
  submitter: { id: string; full_name: string } | null;
  status: PostingStatus;
  notes: string | null;
  sent_with_expired_documents: boolean;
  submitted_at: string;
  updated_at: string;
}

export interface PostingFilters {
  q: string;
  status: string;
  caregiverId: string;
  facilityId: string;
}

export interface CreatePostingInput {
  caregiver_id: string;
  facility_id: string;
  notes: string | null;
  confirm_resubmission: boolean;
  confirm_expired_documents: boolean;
}

const PAGE_SIZE = 25;

export function postingsQueryString(filters: PostingFilters, offset: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.caregiverId) params.set("caregiver_id", filters.caregiverId);
  if (filters.facilityId) params.set("facility_id", filters.facilityId);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  return params.toString();
}

export function listPostings(filters: PostingFilters, offset: number) {
  return api<Page<PostingItem>>(`/postings?${postingsQueryString(filters, offset)}`);
}

export function createPosting(body: CreatePostingInput) {
  return api<PostingItem>("/postings", { method: "POST", body });
}

export function updatePostingStatus(id: string, status: PostingStatus) {
  return api<PostingItem>(`/postings/${id}`, { method: "PATCH", body: { status } });
}