import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router";
import { api } from "../api/client";
import { listFees } from "../api/fees";
import type { PostingItem } from "../api/postings";
import { PostingStatusBadge } from "../components/Badge";
import { FeeForm } from "../components/FeeForm";
import { ErrorNote, LinkButton } from "../components/ui";
import { errorText } from "../lib/errors";

export function PostingFeePage() {
  const { postingId = "" } = useParams();

  const posting = useQuery({
    queryKey: ["postings", "detail", postingId],
    queryFn: () => api<PostingItem>(`/postings/${postingId}`),
  });
  const existing = useQuery({
    queryKey: ["fees", "byPosting", postingId],
    queryFn: () =>
      listFees({ q: "", status: "", overdue: false, followupDueBy: "", postingId }, 0),
    enabled: posting.isSuccess,
  });

  if (posting.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (posting.isError) {
    return <ErrorNote>{errorText(posting.error, "Couldn't load this placement.")}</ErrorNote>;
  }
  if (existing.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (existing.isError) {
    return <ErrorNote>{errorText(existing.error, "Couldn't check for a fee.")}</ErrorNote>;
  }

  const found = existing.data.items[0];
  if (found) return <Navigate to={`/fees/${found.id}`} replace />;

  const item = posting.data;
  if (item.status !== "hired" && item.status !== "ended") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">No fee yet</h1>
        <p className="text-slate-600">
          A fee can only be recorded once {item.caregiver.full_name} has been hired at{" "}
          {item.facility.name}.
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
    <FeeForm
      key={item.id}
      postingId={item.id}
      caregiverName={item.caregiver.full_name}
      facilityName={item.facility.name}
    />
  );
}