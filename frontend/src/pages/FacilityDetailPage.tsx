import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import { getFacility, updateFacility } from "../api/facilities";
import type { RecordStatus } from "../api/types";
import { Badge } from "../components/Badge";
import { PostingCard } from "../components/PostingCard";
import { Button, ErrorNote, LinkButton } from "../components/ui";
import { usePostingsList } from "../hooks/usePostingsList";
import { errorText } from "../lib/errors";
import { formatPhone, plural } from "../lib/format";
import { FACILITY_TYPE_LABELS } from "../lib/labels";

export function FacilityDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();

  const facility = useQuery({
    queryKey: ["facilities", "detail", id],
    queryFn: () => getFacility(id),
  });

  const submissions = usePostingsList(
    { q: "", status: "", caregiverId: "", facilityId: id },
    facility.isSuccess,
  );

  const toggle = useMutation({
    mutationFn: (status: RecordStatus) => updateFacility(id, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["facilities"] }),
  });

  if (facility.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }

  if (facility.isError) {
    const missing = facility.error instanceof ApiError && facility.error.status === 404;
    return (
      <div className="space-y-4">
        <ErrorNote>
          {missing ? "That facility doesn't exist." : errorText(facility.error, "Couldn't load this facility.")}
        </ErrorNote>
        <LinkButton to="/facilities" variant="secondary">
          Back to facilities
        </LinkButton>
      </div>
    );
  }

  const place = facility.data;
  const items = submissions.data?.pages.flatMap((page) => page.items) ?? [];
  const total = submissions.data?.pages[0]?.total ?? 0;

  function onToggle() {
    const next: RecordStatus = place.status === "active" ? "inactive" : "active";
    const message =
      next === "inactive"
        ? `Deactivate ${place.name}? It will be hidden from the default list and can't receive submissions until reactivated.`
        : `Reactivate ${place.name}?`;
    if (window.confirm(message)) toggle.mutate(next);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link to="/facilities" className="text-sm font-medium text-teal-700">
          ← Facilities
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{place.name}</h1>
            <p className="text-slate-600">
              {FACILITY_TYPE_LABELS[place.facility_type]} · {place.city}
            </p>
          </div>
          {place.status === "inactive" && <Badge>Inactive</Badge>}
        </div>

        <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Manager</dt>
            <dd className="font-medium text-slate-900">{place.manager_name}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Phone</dt>
            <dd className="font-medium">
              <a href={`tel:${place.phone}`} className="text-teal-700 underline">
                {formatPhone(place.phone)}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">
              {place.email ? (
                <a href={`mailto:${place.email}`} className="text-teal-700 underline">
                  {place.email}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Address</dt>
            <dd className="font-medium text-slate-900">
              {place.address}, {place.city}
            </dd>
          </div>
        </dl>

        {toggle.isError && <ErrorNote>{errorText(toggle.error)}</ErrorNote>}

        <div className="grid grid-cols-2 gap-3">
          <LinkButton to={`/facilities/${place.id}/edit`} variant="secondary" fullWidth>
            Edit
          </LinkButton>
          <Button variant="secondary" loading={toggle.isPending} onClick={onToggle}>
            {place.status === "active" ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Submissions{submissions.isSuccess ? ` (${total})` : ""}
        </h2>
        {submissions.isPending ? (
          <p className="text-sm text-slate-600">Loading...</p>
        ) : submissions.isError ? (
          <ErrorNote>{errorText(submissions.error, "Couldn't load the submissions.")}</ErrorNote>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-600">No caregivers have been submitted here yet.</p>
        ) : (
          <>
            <p className="text-sm text-slate-500">{plural(total, "submission")}, newest first</p>
            <ul className="space-y-3">
              {items.map((posting) => (
                <li key={posting.id}>
                  <PostingCard posting={posting} hide="facility" />
                </li>
              ))}
            </ul>
            {submissions.hasNextPage && (
              <Button
                variant="secondary"
                loading={submissions.isFetchingNextPage}
                onClick={() => void submissions.fetchNextPage()}
              >
                Load more
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}