import { api } from "./client";
import type { Page } from "./types";

export type AuditTable =
  | "users"
  | "caregivers"
  | "facilities"
  | "postings"
  | "assignments"
  | "fees"
  | "payments"
  | "documents";

export type AuditAction = "INSERT" | "UPDATE" | "DELETE";

export interface FieldChange {
  field: string;
  old: unknown;
  new: unknown;
}

export interface AuditEntry {
  id: number;
  changed_at: string;
  table_name: string;
  row_id: string;
  action: AuditAction;
  changed_by: string | null;
  changed_by_name: string | null;
  changes: FieldChange[];
}

export interface AuditFilters {
  tableName: string;
  action: string;
  rowId: string;
}

const PAGE_SIZE = 25;

export function auditQueryString(filters: AuditFilters, offset: number, limit = PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (filters.tableName) params.set("table_name", filters.tableName);
  if (filters.action) params.set("action", filters.action);
  if (filters.rowId) params.set("row_id", filters.rowId);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return params.toString();
}

export function listAudit(filters: AuditFilters, offset: number) {
  return api<Page<AuditEntry>>(`/audit?${auditQueryString(filters, offset)}`);
}