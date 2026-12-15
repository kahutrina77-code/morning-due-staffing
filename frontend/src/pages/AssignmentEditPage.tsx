import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { getAssignment } from "../api/assignments";
import { AssignmentForm } from "../components/AssignmentForm";
import { ErrorNote } from "../components/ui";
import { errorText } from "../lib/errors";

export function AssignmentEditPage() {
  const { id = "" } = useParams();

  const assignment = useQuery({
    queryKey: ["assignments", "detail", id],
    queryFn: () => getAssignment(id),
  });

  if (assignment.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (assignment.isError) {
    return <ErrorNote>{errorText(assignment.error, "Couldn't load this assignment.")}</ErrorNote>;
  }

  const item = assignment.data;
  return (
    <AssignmentForm
      key={item.id}
      postingId={item.posting.id}
      caregiverName={item.posting.caregiver.full_name}
      facilityName={item.posting.facility.name}
      existing={item}
    />
  );
}