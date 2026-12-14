import { api } from "./client";
import type { Page, RecordStatus } from "./types";

export type FacilityType = "afh" | "group_home" | "assisted_living";

export interface Facility {
  id: string;
  name: string;
  facility_type: FacilityType;
  manager_name: string;
  phone: string;
  email: string | null;
  address: string;
  city: string;
  status: RecordStatus;
  created_at: string;
}

export interface FacilityInput {
  name: string;
  facility_type: FacilityType;
  manager_name: string;
  phone: string;
  email: string | null;
  address: string;
  city: string;
}

export type FacilityChanges = Partial<FacilityInput> & { status?: RecordStatus };

export interface FacilityFilters {
  q: string;
  facilityType: string;
  status: string;
}

const PAGE_SIZE = 25;

export function facilitiesQueryString(filters: FacilityFilters, offset: number): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.facilityType) params.set("facility_type", filters.facilityType);
  if (filters.status) params.set("status", filters.status);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  return params.toString();
}

export function listFacilities(filters: FacilityFilters, offset: number) {
  return api<Page<Facility>>(`/facilities?${facilitiesQueryString(filters, offset)}`);
}

export function getFacility(id: string) {
  return api<Facility>(`/facilities/${id}`);
}

export function createFacility(body: FacilityInput) {
  return api<Facility>("/facilities", { method: "POST", body });
}

export function updateFacility(id: string, body: FacilityChanges) {
  return api<Facility>(`/facilities/${id}`, { method: "PATCH", body });
}