import { api } from "./client";
import type { Page, Role } from "./types";

export interface TeamUser {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  is_active: boolean;
  totp_enabled: boolean;
  must_change_password: boolean;
  is_locked: boolean;
  password_changed_at: string | null;
  created_at: string;
}

export interface NewUserInput {
  email: string;
  full_name: string;
  role: Role;
  password: string;
}

export interface UserChanges {
  full_name?: string;
  role?: Role;
  is_active?: boolean;
}

export interface UserFilters {
  q: string;
  role: string;
  /** "true", "false", or "" for everyone. */
  isActive: string;
}

const PAGE_SIZE = 25;

export function usersQueryString(filters: UserFilters, offset: number, limit = PAGE_SIZE): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.role) params.set("role", filters.role);
  if (filters.isActive) params.set("is_active", filters.isActive);
  params.set("limit", String(limit));
  params.set("offset", String(offset));
  return params.toString();
}

export function listUsers(filters: UserFilters, offset: number) {
  return api<Page<TeamUser>>(`/users?${usersQueryString(filters, offset)}`);
}

export function getUser(id: string) {
  return api<TeamUser>(`/users/${id}`);
}

export function createUser(body: NewUserInput) {
  return api<TeamUser>("/users", { method: "POST", body });
}

export function updateUser(id: string, body: UserChanges) {
  return api<TeamUser>(`/users/${id}`, { method: "PATCH", body });
}

export function resetPassword(id: string, newPassword: string) {
  return api<TeamUser>(`/users/${id}/reset-password`, {
    method: "POST",
    body: { new_password: newPassword },
  });
}

export function resetMfa(id: string) {
  return api<TeamUser>(`/users/${id}/reset-mfa`, { method: "POST" });
}

export function unlockUser(id: string) {
  return api<TeamUser>(`/users/${id}/unlock`, { method: "POST" });
}