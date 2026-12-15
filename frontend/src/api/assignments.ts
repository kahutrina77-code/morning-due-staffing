import { api } from "./client";
import type { Page, PostingStatus } from "./types";

export type Shift = "day" | "evening" | "night" | "overnight" | "flexible";
export type AssignmentStatus = "scheduled" | "active" | "completed" | "cancelled";

export interface Assignment {
  id: string;
  posting: {
    id: string;
    status: PostingStatus;
    caregiver: { id: string; full_name: string };
    facility: { id: string; name: string };
  };
  start_date: string;
  end_date: string | null;
  shift: Shift;
  pay_rate: string | number;
  schedule: string | null;
  status: AssignmentStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AssignmentInput {
  posting_id: string;
  start_date: string;
  end_date: string | null;
  shift: Shift;
  pay_rate: string;
  schedule: string | null;
  notes: string | null;
}

export type AssignmentChanges = Partial<Omit<AssignmentInput, "posting_id">> & {
  status?: AssignmentStatus;
};

export interface AssignmentFilters {
  q: string;
  status: string;
  postingId: string;
  caregiverId: string;
  facilityId: string;
}

const PAGE_SIZE = 25;

export function assignmentsQueryString(
  filters: AssignmentFilters,
  offset: number,
  limit = PAGE_SIZE,
): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.postingId) params.set("posting_id", filters.postingId);
  if (filters.caregiverId) params.set("caregiver_id", filters.caregiverId);
  if (filters.facilityId) params.set("facility_id", filters.facilityId);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return params.toString();
}

export function listAssignments(filters: AssignmentFilters, offset: number) {
  return api<Page<Assignment>>(`/assignments?${assignmentsQueryString(filters, offset)}`);
}

export function getAssignment(id: string) {
  return api<Assignment>(`/assignments/${id}`);
}

export function createAssignment(body: AssignmentInput) {
  return api<Assignment>("/assignments", { method: "POST", body });
}

export function updateAssignment(id: string, body: AssignmentChanges) {
  return api<Assignment>(`/assignments/${id}`, { method: "PATCH", body });
}