import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { getAssignment, updateAssignment, type AssignmentStatus } from "../api/assignments";
import { ApiError } from "../api/client";
import { AssignmentStatusBadge } from "../components/AssignmentBadge";
import { PostingStatusBadge } from "../components/Badge";
import { Button, ErrorNote, LinkButton } from "../components/ui";
import {
  ASSIGNMENT_ACTION_LABELS,
  ASSIGNMENT_STATUS_LABELS,
  NEXT_ASSIGNMENT_STATUSES,
  SHIFT_LABELS,
} from "../lib/assignments";
import { errorText } from "../lib/errors";
import { formatDate } from "../lib/format";
import { formatPayRate } from "../lib/money";

export function AssignmentDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();

  const assignment = useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: () => getAssignment(id),
  });

  const mutation = useMutation({
    mutationFn: (status: AssignmentStatus) => updateAssignment(id, { status }),
    onSuccess: async () => {
      await Promise.all(
        ["assignments", "postings", "caregivers", "facilities"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });

  if (assignment.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }

  if (assignment.isError) {
    const missing = assignment.error instanceof ApiError && assignment.error.status === 404;
    return (
      <div className="space-y-4">
        <ErrorNote>
          {missing
            ? "That assignment doesn't exist."
            : errorText(assignment.error, "Couldn't load this assignment.")}
        </ErrorNote>
        <LinkButton to="/assignments" variant="secondary">
          Back to assignments
        </LinkButton>
      </div>
    );
  }

  const item = assignment.data;
  const next = NEXT_ASSIGNMENT_STATUSES[item.status];

  function change(status: AssignmentStatus) {
    if (status === "completed" || status === "cancelled") {
      const question =
        `Mark this assignment as ${ASSIGNMENT_STATUS_LABELS[status].toLowerCase()}? ` +
        "This also ends the placement, so the caregiver can be submitted to this facility again.";
      if (!window.confirm(question)) return;
    }
    mutation.mutate(status);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Link to="/assignments" className="text-sm font-medium text-teal-700">
          ← Assignments
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <Link
              to={`/caregivers/${item.posting.caregiver.id}`}
              className="block truncate text-2xl font-bold tracking-tight text-teal-700"
            >
              {item.posting.caregiver.full_name}
            </Link>
            <Link
              to={`/facilities/${item.posting.facility.id}`}
              className="block truncate font-medium text-teal-700"
            >
              {item.posting.facility.name}
            </Link>
          </div>
          <AssignmentStatusBadge status={item.status} />
        </div>

        <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Start date</dt>
            <dd className="font-medium text-slate-900">{formatDate(item.start_date)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">End date</dt>
            <dd className="font-medium text-slate-900">
              {item.end_date ? formatDate(item.end_date) : "Not set"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Shift</dt>
            <dd className="font-medium text-slate-900">{SHIFT_LABELS[item.shift]}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Pay rate</dt>
            <dd className="font-medium text-slate-900">{formatPayRate(item.pay_rate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Schedule</dt>
            <dd className="font-medium text-slate-900">{item.schedule ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Notes</dt>
            <dd className="font-medium text-slate-900">{item.notes ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Placement</dt>
            <dd className="pt-1">
              <PostingStatusBadge status={item.posting.status} />
            </dd>
          </div>
        </dl>
      </div>

      {mutation.isError && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

      <div className="grid grid-cols-2 gap-3">
        <LinkButton to={`/assignments/${item.id}/edit`} variant="secondary" fullWidth>
          Edit
        </LinkButton>
        {next.map((status) => (
          <Button
            key={status}
            variant="secondary"
            disabled={mutation.isPending}
            loading={mutation.isPending && mutation.variables === status}
            onClick={() => change(status)}
          >
            {ASSIGNMENT_ACTION_LABELS[status]}
          </Button>
        ))}
      </div>
    </div>
  );
}