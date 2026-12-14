import type { FacilityType } from "../api/facilities";
import type { Credential, DocumentType, ExpiryStatus, PostingStatus } from "../api/types";

export const CREDENTIALS: Credential[] = ["CNA", "HCA", "LPN", "RN"];

export const FACILITY_TYPES: FacilityType[] = ["afh", "group_home", "assisted_living"];

export const FACILITY_TYPE_LABELS: Record<FacilityType, string> = {
  afh: "Adult family home",
  group_home: "Group home",
  assisted_living: "Assisted living",
};

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  certification: "Certification",
  background_check: "Background check",
  tb_test: "TB test",
  cpr_first_aid: "CPR / first aid",
  training: "Training",
  identification: "Identification",
  work_authorization: "Work authorization",
  reference: "Reference",
  other: "Other",
};

export const POSTING_STATUSES: PostingStatus[] = [
  "pending",
  "interview",
  "hired",
  "declined",
  "withdrawn",
  "ended",
];

export const POSTING_STATUS_LABELS: Record<PostingStatus, string> = {
  pending: "Pending",
  interview: "Interview",
  hired: "Hired",
  declined: "Declined",
  withdrawn: "Withdrawn",
  ended: "Ended",
};

export const POSTING_ACTION_LABELS: Record<PostingStatus, string> = {
  pending: "Back to pending",
  interview: "Move to interview",
  hired: "Mark hired",
  declined: "Mark declined",
  withdrawn: "Mark withdrawn",
  ended: "End placement",
};

export const EXPIRY_LABELS: Record<ExpiryStatus, string> = {
  none: "No expiry date",
  valid: "Valid",
  expiring_soon: "Expiring soon",
  expired: "Expired",
};