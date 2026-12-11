export type Role = "owner" | "staff";

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  totp_enabled: boolean;
  must_change_password: boolean;
}