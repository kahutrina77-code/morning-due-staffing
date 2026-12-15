import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { getFee } from "../api/fees";
import { FeeForm } from "../components/FeeForm";
import { ErrorNote } from "../components/ui";
import { errorText } from "../lib/errors";

export function FeeEditPage() {
  const { id = "" } = useParams();

  const fee = useQuery({ queryKey: ["fees", "detail", id], queryFn: () => getFee(id) });

  if (fee.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (fee.isError) {
    return <ErrorNote>{errorText(fee.error, "Couldn't load this fee.")}</ErrorNote>;
  }

  const item = fee.data;
  return (
    <FeeForm
      key={item.id}
      postingId={item.posting.id}
      caregiverName={item.posting.caregiver.full_name}
      facilityName={item.posting.facility.name}
      existing={item}
    />
  );
}