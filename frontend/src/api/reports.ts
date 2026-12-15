import { api } from "./client";
import type { AssignmentStatus } from "./assignments";
import type { FacilityType } from "./facilities";
import type { Money, PaymentMethod } from "./fees";
import type { PostingStatus } from "./types";

export interface PlacementHire {
  hired_on: string;
  caregiver: string;
  facility: string;
  facility_type: FacilityType;
  posting_status: PostingStatus;
}

export interface PlacementsReport {
  month: string;
  submitted: number;
  hired: number;
  hires_by_facility_type: Record<FacilityType, number>;
  postings_by_status: Record<PostingStatus, number>;
  assignments_by_status: Record<AssignmentStatus, number>;
  hires: PlacementHire[];
}

export interface MethodTotal {
  method: PaymentMethod;
  total: Money;
  count: number;
}

export interface RevenueReport {
  month: string;
  invoiced_total: Money;
  invoiced_count: number;
  collected_total: Money;
  payments_count: number;
  collected_by_method: MethodTotal[];
  outstanding_total: Money;
  outstanding_count: number;
  overdue_total: Money;
  overdue_count: number;
}

export function getPlacementsReport(month: string) {
  return api<PlacementsReport>(`/reports/placements?month=${month}`);
}

export function getRevenueReport(month: string) {
  return api<RevenueReport>(`/reports/revenue?month=${month}`);
}

export function reportCsvUrl(kind: "placements" | "revenue", month: string): string {
  return `/api/v1/reports/${kind}.csv?month=${month}`;
}