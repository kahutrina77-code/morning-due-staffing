import { api } from "./client";
import type { User } from "./types";

export interface TwoStepSetup {
  secret: string;
  otpauth_uri: string;
}

export function startTwoStepSetup() {
  return api<TwoStepSetup>("/auth/mfa/setup", { method: "POST" });
}

export function enableTwoStep(code: string) {
  return api<User>("/auth/mfa/enable", { method: "POST", body: { code } });
}