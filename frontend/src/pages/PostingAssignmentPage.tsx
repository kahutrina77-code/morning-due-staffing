import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router";
import { listAssignments } from "../api/assignments";
import { api } from "../api/client";
import type { PostingItem } from "../api/postings";
import { AssignmentForm } from "../components/AssignmentForm";
import { PostingStatusBadge } from "../components/Badge";
import { ErrorNote, LinkButton } from "../components/ui";
import { errorText } from "../lib/errors";

export function PostingAssignmentPage() {
  const { postingId = "" } = useParams();

  const posting = useQuery({
    queryKey: ["postings", "detail", postingId],
    queryFn: () => api<PostingItem>(`/postings/${postingId}`),
  });
  const existing = useQuery({
    queryKey: ["assignments", "byPosting", postingId],
    queryFn: () =>
      listAssignments({ q: "", status: "", postingId, caregiverId: "", facilityId: "" }, 0),
    enabled: posting.isSuccess,
  });

  if (posting.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (posting.isError) {
    return <ErrorNote>{errorText(posting.error, "Couldn't load this posting.")}</ErrorNote>;
  }
  if (existing.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (existing.isError) {
    return <ErrorNote>{errorText(existing.error, "Couldn't check for an assignment.")}</ErrorNote>;
  }

  const found = existing.data.items[0];
  if (found) return <Navigate to={`/assignments/${found.id}`} replace />;

  const item = posting.data;
  if (item.status !== "hired") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">No assignment</h1>
        <p className="text-slate-600">
          {item.caregiver.full_name} at {item.facility.name} has no assignment. One can only be
          created while the posting is hired.
        </p>
        <PostingStatusBadge status={item.status} />
        <div>
          <LinkButton to="/postings" variant="secondary">
            Back to postings
          </LinkButton>
        </div>
      </div>
    );
  }

  return (
    <AssignmentForm
      key={item.id}
      postingId={item.id}
      caregiverName={item.caregiver.full_name}
      facilityName={item.facility.name}
    />
  );
}