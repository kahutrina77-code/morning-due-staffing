import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { updatePostingStatus, type PostingItem } from "../api/postings";
import type { PostingStatus } from "../api/types";
import { useAuth } from "../auth/context";
import { errorText } from "../lib/errors";
import { formatDateTime } from "../lib/format";
import { POSTING_ACTION_LABELS, POSTING_STATUS_LABELS } from "../lib/labels";
import { FINAL_STATUSES, NEXT_STATUSES } from "../lib/postings";
import { PostingStatusBadge } from "./Badge";
import { Button, ErrorNote, LinkButton } from "./ui";

interface Props {
  posting: PostingItem;
  /** Hide a name when the page it sits on already makes it obvious. */
  hide?: "caregiver" | "facility";
}

export function PostingCard({ posting, hide }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const mutation = useMutation({
    mutationFn: (status: PostingStatus) => updatePostingStatus(posting.id, status),
    onSuccess: async (_saved, status) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["postings"] }),
        queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
        queryClient.invalidateQueries({ queryKey: ["facilities"] }),
      ]);
      if (status === "hired") navigate(`/postings/${posting.id}/assignment`);
    },
  });

  function change(next: PostingStatus) {
    if (next !== "interview") {
      const warning = FINAL_STATUSES.has(next) ? " This can't be undone." : "";
      const question = `Change to "${POSTING_STATUS_LABELS[next]}" for ${posting.caregiver.full_name} at ${posting.facility.name}?${warning}`;
      if (!window.confirm(question)) return;
    }
    mutation.mutate(next);
  }

  const next = NEXT_STATUSES[posting.status];
  const hasAssignment = posting.status === "hired" || posting.status === "ended";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          {hide !== "caregiver" && (
            <Link
              to={`/caregivers/${posting.caregiver.id}`}
              className="block truncate font-semibold text-teal-700"
            >
              {posting.caregiver.full_name}
            </Link>
          )}
          {hide !== "facility" && (
            <Link
              to={`/facilities/${posting.facility.id}`}
              className="block truncate text-sm font-medium text-teal-700"
            >
              {posting.facility.name}
            </Link>
          )}
          <p className="text-sm text-slate-600">{formatDateTime(posting.submitted_at)}</p>
          <p className="text-sm text-slate-600">
            Submitted by {posting.submitter?.full_name ?? "a removed user"}
          </p>
        </div>
        <PostingStatusBadge status={posting.status} />
      </div>

      {posting.sent_with_expired_documents && (
        <p className="mt-2 text-sm font-medium text-amber-800">Sent with an expired document</p>
      )}
      {posting.notes && <p className="mt-2 text-sm text-slate-700">{posting.notes}</p>}

      {hasAssignment && (
        <div className={`mt-3 grid gap-2 ${isOwner ? "grid-cols-2" : "grid-cols-1"}`}>
          <LinkButton to={`/postings/${posting.id}/assignment`} variant="secondary" fullWidth>
            Assignment
          </LinkButton>
          {isOwner && (
            <LinkButton to={`/postings/${posting.id}/fee`} variant="secondary" fullWidth>
              Fee
            </LinkButton>
          )}
        </div>
      )}

      {next.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {next.map((status) => (
            <Button
              key={status}
              variant="secondary"
              disabled={mutation.isPending}
              loading={mutation.isPending && mutation.variables === status}
              onClick={() => change(status)}
            >
              {POSTING_ACTION_LABELS[status]}
            </Button>
          ))}
        </div>
      )}

      {mutation.isError && (
        <div className="mt-3">
          <ErrorNote>{errorText(mutation.error)}</ErrorNote>
        </div>
      )}
    </div>
  );
}