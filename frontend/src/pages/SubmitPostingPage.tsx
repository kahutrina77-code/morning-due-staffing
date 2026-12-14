import { useState, type FormEvent } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import { getCaregiver } from "../api/caregivers";
import { listFacilities, type Facility } from "../api/facilities";
import { createPosting } from "../api/postings";
import type { Caregiver } from "../api/types";
import { PostingStatusBadge } from "../components/Badge";
import { Textarea } from "../components/Textarea";
import { Button, ErrorNote, Field, LinkButton } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { errorText } from "../lib/errors";
import { formatDate, formatDateTime, plural } from "../lib/format";
import { DOCUMENT_TYPE_LABELS, FACILITY_TYPE_LABELS } from "../lib/labels";
import { parsePostingConflict, type PostingConflict } from "../lib/postingConflicts";

interface Flags {
  resubmission: boolean;
  expired: boolean;
}

const NO_FLAGS: Flags = { resubmission: false, expired: false };

interface PanelProps {
  conflict: PostingConflict;
  caregiverName: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConflictPanel({ conflict, caregiverName, busy, onConfirm, onCancel }: PanelProps) {
  if (conflict.kind === "open") {
    return (
      <div className="space-y-3">
        <ErrorNote>{conflict.message}</ErrorNote>
        <p className="text-sm text-slate-600">
          A caregiver can't be submitted to the same facility twice while the first submission is
          still open. Update its status first.
        </p>
        <LinkButton
          to={`/postings?q=${encodeURIComponent(caregiverName)}`}
          variant="secondary"
          fullWidth
        >
          See {caregiverName}'s postings
        </LinkButton>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p className="font-semibold">{conflict.message}</p>

      {conflict.kind === "resubmission" && (
        <ul className="space-y-2">
          {conflict.previous.map((previous) => (
            <li key={previous.id} className="flex flex-wrap items-center gap-2">
              <PostingStatusBadge status={previous.status} />
              <span>
                {formatDateTime(previous.submitted_at)} · by{" "}
                {previous.submitted_by ?? "a removed user"}
              </span>
            </li>
          ))}
        </ul>
      )}

      {conflict.kind === "expired" && (
        <>
          <ul className="list-disc space-y-1 pl-5">
            {conflict.documents.map((document) => (
              <li key={document.id}>
                {document.label ?? DOCUMENT_TYPE_LABELS[document.doc_type]}: expired{" "}
                {formatDate(document.expires_on)} ({plural(document.days_expired, "day")} ago)
              </li>
            ))}
          </ul>
          <p>If you continue, this submission will be marked as sent with an expired document.</p>
        </>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button loading={busy} onClick={onConfirm}>
          Submit anyway
        </Button>
      </div>
    </div>
  );
}

function SubmitForm({ caregiver }: { caregiver: Caregiver }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Facility | null>(null);
  const [notes, setNotes] = useState("");
  const [flags, setFlags] = useState<Flags>(NO_FLAGS);
  const [conflict, setConflict] = useState<PostingConflict | null>(null);

  const q = useDebounce(search.trim(), 300);
  const facilities = useQuery({
    queryKey: ["facilities", "picker", q],
    queryFn: () => listFacilities({ q, facilityType: "", status: "active" }, 0),
    placeholderData: keepPreviousData,
  });

  const mutation = useMutation({
    mutationFn: (variables: { facilityId: string; flags: Flags }) =>
      createPosting({
        caregiver_id: caregiver.id,
        facility_id: variables.facilityId,
        notes: notes.trim() || null,
        confirm_resubmission: variables.flags.resubmission,
        confirm_expired_documents: variables.flags.expired,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["caregivers"] }),
        queryClient.invalidateQueries({ queryKey: ["postings"] }),
        queryClient.invalidateQueries({ queryKey: ["facilities"] }),
      ]);
      navigate(`/caregivers/${caregiver.id}`, { replace: true });
    },
    onError: (error) => setConflict(parsePostingConflict(error)),
  });

  function choose(facility: Facility) {
    setSelected(facility);
    setFlags(NO_FLAGS);
    setConflict(null);
    mutation.reset();
  }

  function submit(next: Flags) {
    if (!selected) return;
    mutation.mutate({ facilityId: selected.id, flags: next });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submit(flags);
  }

  function confirm(kind: keyof Flags) {
    const next: Flags = { ...flags, [kind]: true };
    setFlags(next);
    setConflict(null);
    submit(next);
  }

  const shown = facilities.data?.items ?? [];
  const total = facilities.data?.total ?? 0;

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <Link to={`/caregivers/${caregiver.id}`} className="text-sm font-medium text-teal-700">
          ← {caregiver.full_name}
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Submit to a facility</h1>
        <p className="text-slate-600">
          {caregiver.full_name} · {caregiver.credential} · {caregiver.city}
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-3">
          <Field
            id="facility-search"
            label="Find a facility"
            type="search"
            inputMode="search"
            placeholder="Search by name or city"
            autoComplete="off"
            maxLength={100}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          {facilities.isPending ? (
            <p className="text-sm text-slate-600">Loading...</p>
          ) : facilities.isError ? (
            <ErrorNote>{errorText(facilities.error, "Couldn't load facilities.")}</ErrorNote>
          ) : shown.length === 0 ? (
            <p className="text-sm text-slate-600">No active facilities match.</p>
          ) : (
            <>
              <ul className="space-y-2">
                {shown.map((facility) => {
                  const chosen = selected?.id === facility.id;
                  return (
                    <li key={facility.id}>
                      <button
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => choose(facility)}
                        className={`w-full rounded-xl border p-4 text-left ${
                          chosen
                            ? "border-teal-600 bg-teal-50 ring-2 ring-teal-600/30"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <span className="block truncate font-semibold text-slate-900">
                          {facility.name}
                        </span>
                        <span className="block text-sm text-slate-600">
                          {FACILITY_TYPE_LABELS[facility.facility_type]} · {facility.city}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {total > shown.length && (
                <p className="text-sm text-slate-500">
                  Showing {shown.length} of {total}. Type to narrow the list.
                </p>
              )}
            </>
          )}
        </div>

        <Textarea
          id="notes"
          label="Notes (optional)"
          maxLength={1000}
          placeholder="Anything the owner should know about this submission"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />

        {conflict && (
          <ConflictPanel
            conflict={conflict}
            caregiverName={caregiver.full_name}
            busy={mutation.isPending}
            onConfirm={() => confirm(conflict.kind === "resubmission" ? "resubmission" : "expired")}
            onCancel={() => setConflict(null)}
          />
        )}
        {mutation.isError && !conflict && <ErrorNote>{errorText(mutation.error)}</ErrorNote>}

        <Button type="submit" disabled={!selected} loading={mutation.isPending && !conflict}>
          {selected ? `Submit to ${selected.name}` : "Choose a facility"}
        </Button>
      </form>
    </div>
  );
}

export function SubmitPostingPage() {
  const { id = "" } = useParams();

  const caregiver = useQuery({
    queryKey: ["caregivers", "detail", id],
    queryFn: () => getCaregiver(id),
  });

  if (caregiver.isPending) {
    return <p className="py-8 text-center text-slate-600">Loading...</p>;
  }
  if (caregiver.isError) {
    return <ErrorNote>{errorText(caregiver.error, "Couldn't load this caregiver.")}</ErrorNote>;
  }
  if (caregiver.data.status !== "active") {
    return (
      <div className="space-y-4">
        <ErrorNote>
          {caregiver.data.full_name} is inactive and can't be submitted to facilities. Reactivate
          them first.
        </ErrorNote>
        <LinkButton to={`/caregivers/${id}`} variant="secondary">
          Back
        </LinkButton>
      </div>
    );
  }

  return <SubmitForm key={id} caregiver={caregiver.data} />;
}