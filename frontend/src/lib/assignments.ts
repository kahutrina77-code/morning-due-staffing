import type { AssignmentStatus, Shift } from "../api/assignments";

export const SHIFTS: Shift[] = ["day", "evening", "night", "overnight", "flexible"];

export const SHIFT_LABELS: Record<Shift, string> = {
  day: "Day",
  evening: "Evening",
  night: "Night",
  overnight: "Overnight",
  flexible: "Flexible",
};

export const ASSIGNMENT_STATUSES: AssignmentStatus[] = [
  "scheduled",
  "active",
  "completed",
  "cancelled",
];

export const ASSIGNMENT_STATUS_LABELS: Record<AssignmentStatus, string> = {
  scheduled: "Scheduled",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const ASSIGNMENT_ACTION_LABELS: Record<AssignmentStatus, string> = {
  scheduled: "Back to scheduled",
  active: "Mark active",
  completed: "Mark completed",
  cancelled: "Cancel assignment",
};

/** Mirrors the backend's rules, so the screen only offers moves the server will accept. */
export const NEXT_ASSIGNMENT_STATUSES: Record<AssignmentStatus, AssignmentStatus[]> = {
  scheduled: ["active", "cancelled"],
  active: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};