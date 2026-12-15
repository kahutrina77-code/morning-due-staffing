import type { AssignmentStatus } from "../api/assignments";
import { ASSIGNMENT_STATUS_LABELS } from "../lib/assignments";
import { Badge, type Tone } from "./Badge";

const TONES: Record<AssignmentStatus, Tone> = {
  scheduled: "blue",
  active: "green",
  completed: "gray",
  cancelled: "red",
};

export function AssignmentStatusBadge({ status }: { status: AssignmentStatus }) {
  return <Badge tone={TONES[status]}>{ASSIGNMENT_STATUS_LABELS[status]}</Badge>;
}