import type { PaymentMethod, PaymentStatus } from "../api/fees";

export const PAYMENT_STATUSES: PaymentStatus[] = [
  "pending",
  "invoiced",
  "partially_paid",
  "paid",
  "waived",
];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "Not invoiced",
  invoiced: "Invoiced",
  partially_paid: "Partly paid",
  paid: "Paid",
  waived: "Waived",
};

export const PAYMENT_METHODS: PaymentMethod[] = ["check", "ach", "cash", "card", "other"];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  check: "Check",
  ach: "Bank transfer (ACH)",
  cash: "Cash",
  card: "Card",
  other: "Other",
};