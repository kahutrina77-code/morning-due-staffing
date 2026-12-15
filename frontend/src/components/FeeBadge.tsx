import type { PaymentStatus } from "../api/fees";
import { PAYMENT_STATUS_LABELS } from "../lib/fees";
import { Badge, type Tone } from "./Badge";

const TONES: Record<PaymentStatus, Tone> = {
  pending: "gray",
  invoiced: "blue",
  partially_paid: "amber",
  paid: "green",
  waived: "gray",
};

export function FeeStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={TONES[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}