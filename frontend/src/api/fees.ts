import { api } from "./client";
import type { Page, PostingStatus } from "./types";

export type PaymentStatus = "pending" | "invoiced" | "partially_paid" | "paid" | "waived";
export type PaymentMethod = "check" | "ach" | "cash" | "card" | "other";
export type Money = string | number;

export interface Fee {
  id: string;
  posting: {
    id: string;
    status: PostingStatus;
    caregiver: { id: string; full_name: string };
    facility: { id: string; name: string };
  };
  agreed_amount: Money;
  amount_paid: Money;
  balance: Money;
  payment_status: PaymentStatus;
  waived: boolean;
  invoiced_on: string | null;
  due_date: string | null;
  followup_due: string | null;
  is_overdue: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  fee_id: string;
  amount: Money;
  paid_on: string;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  voided: boolean;
  voided_at: string | null;
  void_reason: string | null;
  created_at: string;
}

export interface FeeInput {
  posting_id: string;
  agreed_amount: string;
  invoiced_on: string | null;
  due_date: string | null;
  followup_due: string | null;
  notes: string | null;
}

export type FeeChanges = Partial<Omit<FeeInput, "posting_id">> & { waived?: boolean };

export interface PaymentInput {
  amount: string;
  paid_on: string;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
}

export interface FeeFilters {
  q: string;
  status: string;
  overdue: boolean;
  followupDueBy: string;
  postingId: string;
}

const PAGE_SIZE = 25;

export function feesQueryString(filters: FeeFilters, offset: number, limit = PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.overdue) params.set("overdue", "true");
  if (filters.followupDueBy) params.set("followup_due_by", filters.followupDueBy);
  if (filters.postingId) params.set("posting_id", filters.postingId);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return params.toString();
}

export function listFees(filters: FeeFilters, offset: number) {
  return api<Page<Fee>>(`/fees?${feesQueryString(filters, offset)}`);
}

export function getFee(id: string) {
  return api<Fee>(`/fees/${id}`);
}

export function createFee(body: FeeInput) {
  return api<Fee>("/fees", { method: "POST", body });
}

export function updateFee(id: string, body: FeeChanges) {
  return api<Fee>(`/fees/${id}`, { method: "PATCH", body });
}

export function listPayments(feeId: string) {
  return api<Payment[]>(`/fees/${feeId}/payments`);
}

export function addPayment(feeId: string, body: PaymentInput) {
  return api<Payment>(`/fees/${feeId}/payments`, { method: "POST", body });
}

export function voidPayment(feeId: string, paymentId: string, reason: string) {
  return api<Payment>(`/fees/${feeId}/payments/${paymentId}/void`, {
    method: "POST",
    body: { reason },
  });
}