import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listAssignments, type Assignment } from "../api/assignments";
import { AssignmentStatusBadge } from "../components/AssignmentBadge";
import { PlacementTabs } from "../components/PlacementTabs";
import { Button, ErrorNote, Field, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import {
  ASSIGNMENT_STATUS_LABELS,
  ASSIGNMENT_STATUSES,
  SHIFT_LABELS,
} from "../lib/assignments";
import { errorText } from "../lib/errors";
import { formatDate, plural } from "../lib/format";
import { formatPayRate } from "../lib/money";

function AssignmentCard({ assignment }: { assignment: Assignment }) {
  return (
    <Link
      to={`/assignments/${assignment.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">
            {assignment.posting.caregiver.full_name}
          </p>
          <p className="truncate text-sm text-slate-600">{assignment.posting.facility.name}</p>
          <p className="text-sm text-slate-600">
            {SHIFT_LABELS[assignment.shift]} · {formatPayRate(assignment.pay_rate)}
          </p>
          <p className="text-sm text-slate-600">
            {formatDate(assignment.start_date)} to{" "}
            {assignment.end_date ? formatDate(assignment.end_date) : "ongoing"}
          </p>
        </div>
        <AssignmentStatusBadge status={assignment.status} />
      </div>
    </Link>
  );
}

export function AssignmentsPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const status = ASSIGNMENT_STATUSES.find((value) => value === params.get("status")) ?? "";
  const q = useDebounce(text.trim(), 300);

  function setFilter(name: string, value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  }

  const query = useInfiniteQuery({
    queryKey: ["assignments", "list", q, status],
    queryFn: ({ pageParam }) =>
      listAssignments({ q, status, postingId: "", caregiverId: "", facilityId: "" }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const searching = q !== "" || status !== "";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Postings</h1>
      <PlacementTabs />

      <Field
        id="search"
        label="Search assignments"
        hideLabel
        type="search"
        inputMode="search"
        placeholder="Search by caregiver or facility"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => setFilter("q", event.target.value)}
      />

      <Select
        id="status"
        label="Status"
        hideLabel
        value={status}
        onChange={(event) => setFilter("status", event.target.value)}
      >
        <option value="">All statuses</option>
        {ASSIGNMENT_STATUSES.map((value) => (
          <option key={value} value={value}>
            {ASSIGNMENT_STATUS_LABELS[value]}
          </option>
        ))}
      </Select>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load assignments.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">
          {searching
            ? "No assignments match your search."
            : "No assignments yet. Mark a posting as hired to create one."}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "assignment")}, newest start first</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((assignment) => (
              <li key={assignment.id}>
                <AssignmentCard assignment={assignment} />
              </li>
            ))}
          </ul>
          {query.hasNextPage && (
            <Button
              variant="secondary"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Load more
            </Button>
          )}
        </>
      )}
    </div>
  );
}