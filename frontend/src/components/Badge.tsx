import type { ReactNode } from "react";
import type { ExpiryStatus, PostingStatus } from "../api/types";
import { EXPIRY_LABELS, POSTING_STATUS_LABELS } from "../lib/labels";

export type Tone = "gray" | "green" | "amber" | "red" | "blue";

const tones: Record<Tone, string> = {
  gray: "bg-slate-100 text-slate-700",
  green: "bg-emerald-100 text-emerald-800",
  amber: "bg-amber-100 text-amber-900",
  red: "bg-red-100 text-red-800",
  blue: "bg-sky-100 text-sky-800",
};

export function Badge({ tone = "gray", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

const POSTING_TONES: Record<PostingStatus, Tone> = {
  pending: "gray",
  interview: "blue",
  hired: "green",
  declined: "red",
  withdrawn: "gray",
  ended: "gray",
};

export function PostingStatusBadge({ status }: { status: PostingStatus }) {
  return <Badge tone={POSTING_TONES[status]}>{POSTING_STATUS_LABELS[status]}</Badge>;
}

const EXPIRY_TONES: Record<ExpiryStatus, Tone> = {
  none: "gray",
  valid: "green",
  expiring_soon: "amber",
  expired: "red",
};

export function ExpiryBadge({ status }: { status: ExpiryStatus }) {
  if (status === "none") return null;
  return <Badge tone={EXPIRY_TONES[status]}>{EXPIRY_LABELS[status]}</Badge>;
}