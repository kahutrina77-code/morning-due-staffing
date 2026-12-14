import type { PostingStatus } from "../api/types";

export const NEXT_STATUSES: Record<PostingStatus, PostingStatus[]> = {
  pending: ["interview", "hired", "declined", "withdrawn"],
  interview: ["hired", "declined", "withdrawn"],
  hired: ["ended"],
  declined: [],
  withdrawn: [],
  ended: [],
};

/** Statuses with no way back, so the screen asks "are you sure?" harder for them. */
export const FINAL_STATUSES: ReadonlySet<PostingStatus> = new Set<PostingStatus>([
  "declined",
  "withdrawn",
  "ended",
]);