import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import { getCaregiver, getCaregiverPostings, updateCaregiver } from "../api/caregivers";
import { ApiError } from "../api/client";
import { listCaregiverDocuments } from "../api/documents";
import type { PostingHistoryItem, RecordStatus } from "../api/types";
import { Badge, PostingStatusBadge } from "../components/Badge";
import { DocumentCard } from "../components/DocumentCard";
import { Button, ErrorNote, LinkButton } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatDateTime, formatPhone, plural } from "../lib/format";

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function HistoryRow({ item }: { item: PostingHistoryItem }) {
  return (
    <li className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/facilities/${item.facility.id}`}
            className="block truncate font-semibold text-teal-700"
          >
            {item.facility.name}
          </Link>
          <p className="text-sm text-slate-600">{formatDateTime(item.submitted_at)}</p>
          <p className="text-sm text-slate-600">
            Submitted by {item.submitter?.full_name ?? "a removed user"}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <PostingStatusBadge status={item.status} />
          {item.sequence === 1 && <Badge tone="blue">First submission</Badge>}
        </div>
      </div>
      {item.sent_with_expired_documents && (
        <p className="mt-2 text-sm font-medium text-amber-800">Sent with an expired document</p>
      )}
      {item.notes && <p className="mt-2 text-sm text-slate-700">{item.notes}</p>}
      {(item.status === "hired" || item.status === "ended") && (
        <Link
          to={`/postings/${item.id}/assignment`}
          className="mt-2 inline-block text-sm font-semibold text-teal-700 underline"
        >
          Assignment details
        </Link>
      )}
    </li>
  );
}

export function CaregiverDetailPage() {
  const { id = "" } = useParams();
  const queryClient = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);

  const caregiver = useQuery({
    queryKey: ["caregivers", "detail", id],
    queryFn: () => getCaregiver(id),
  });
  const history = useQuery({
    queryKey: ["caregivers", "postings", id],
    queryFn: () => getCaregiverPostings(id),
    enabled: caregiver.isSuccess,
  });
  const documents = useQuery({
    queryKey: ["caregivers", "documents", id, showArchived],
    queryFn: () => listCaregiverDocuments(id, showArchived),
    enabled: caregiver.isSuccess,
  });

  const toggle = useMutation({
    mutationFn: (status: RecordStatus) => updateCaregiver(id, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
  });

  if (caregiver.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }

  if (caregiver.isError) {
    const missing = caregiver.error instanceof ApiError && caregiver.error.status === 404;
    return (
      <div className="space-y-4">
        <ErrorNote>
          {missing
            ? "That caregiver doesn't exist."
            : errorText(caregiver.error, "Couldn't load this caregiver.")}
        </ErrorNote>
        <LinkButton to="/caregivers" variant="secondary">
          Back to caregivers
        </LinkButton>
      </div>
    );
  }

  const person = caregiver.data;

  function onToggle() {
    const next: RecordStatus = person.status === "active" ? "inactive" : "active";
    const message =
      next === "inactive"
        ? `Deactivate ${person.full_name}? They will be hidden from the default list and can't be submitted to facilities until reactivated.`
        : `Reactivate ${person.full_name}?`;
    if (window.confirm(message)) toggle.mutate(next);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <Link to="/caregivers" className="text-sm font-medium text-teal-700">
          ← Caregivers
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{person.full_name}</h1>
            <p className="text-slate-600">
              {person.city} · {plural(person.experience_years, "yr")} experience
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <Badge tone="blue">{person.credential}</Badge>
            {person.status === "inactive" && <Badge>Inactive</Badge>}
          </div>
        </div>

        <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Phone</dt>
            <dd className="font-medium">
              <a href={`tel:${person.phone}`} className="text-teal-700 underline">
                {formatPhone(person.phone)}
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">
              {person.email ? (
                <a href={`mailto:${person.email}`} className="text-teal-700 underline">
                  {person.email}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Availability</dt>
            <dd className="font-medium text-slate-900">{person.availability ?? "—"}</dd>
          </div>
        </dl>

        {person.status === "active" && (
          <LinkButton to={`/caregivers/${person.id}/submit`} fullWidth>
            Submit to a facility
          </LinkButton>
        )}

        {toggle.isError && <ErrorNote>{errorText(toggle.error)}</ErrorNote>}

        <div className="grid grid-cols-2 gap-3">
          <LinkButton to={`/caregivers/${person.id}/edit`} variant="secondary" fullWidth>
            Edit
          </LinkButton>
          <Button variant="secondary" loading={toggle.isPending} onClick={onToggle}>
            {person.status === "active" ? "Deactivate" : "Reactivate"}
          </Button>
        </div>
      </div>

      <Section title="Submission history">
        {history.isPending ? (
          <p className="text-sm text-slate-600">Loading...</p>
        ) : history.isError ? (
          <ErrorNote>{errorText(history.error, "Couldn't load the history.")}</ErrorNote>
        ) : history.data.length === 0 ? (
          <p className="text-sm text-slate-600">Not submitted to any facility yet.</p>
        ) : (
          <ul className="space-y-3">
            {history.data.map((item) => (
              <HistoryRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </Section>

      <Section
        title="Documents"
        action={<LinkButton to={`/caregivers/${person.id}/documents/new`}>Add</LinkButton>}
      >
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
            className="h-5 w-5 accent-teal-700"
          />
          Show archived
        </label>
        {documents.isPending ? (
          <p className="text-sm text-slate-600">Loading...</p>
        ) : documents.isError ? (
          <ErrorNote>{errorText(documents.error, "Couldn't load the documents.")}</ErrorNote>
        ) : documents.data.length === 0 ? (
          <p className="text-sm text-slate-600">
            {showArchived ? "No documents on file." : "No documents on file. Tap Add to upload one."}
          </p>
        ) : (
          <ul className="space-y-3">
            {documents.data.map((document) => (
              <li key={document.id}>
                <DocumentCard document={document} />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}