import type { AuditAction, AuditTable } from "../api/audit";

export const AUDIT_TABLES: AuditTable[] = [
  "users",
  "caregivers",
  "facilities",
  "postings",
  "assignments",
  "fees",
  "payments",
  "documents",
];

export const AUDIT_TABLE_LABELS: Record<AuditTable, string> = {
  users: "Team accounts",
  caregivers: "Caregivers",
  facilities: "Facilities",
  postings: "Postings",
  assignments: "Assignments",
  fees: "Fees",
  payments: "Payments",
  documents: "Documents",
};

export const AUDIT_ACTIONS: AuditAction[] = ["INSERT", "UPDATE", "DELETE"];

export const AUDIT_ACTION_LABELS: Record<AuditAction, string> = {
  INSERT: "Created",
  UPDATE: "Changed",
  DELETE: "Deleted",
};

export function tableLabel(name: string): string {
  const labels: Record<string, string> = AUDIT_TABLE_LABELS;
  return labels[name] ?? name;
}

export function fieldLabel(field: string): string {
  const text = field.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function clip(text: string): string {
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "string") return clip(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  return clip(JSON.stringify(value));
}

export function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}