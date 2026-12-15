import { useSearchParams } from "react-router";
import { PlacementTabs } from "../components/PlacementTabs";
import { PostingCard } from "../components/PostingCard";
import { Button, ErrorNote, Field, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { usePostingsList } from "../hooks/usePostingsList";
import { errorText } from "../lib/errors";
import { plural } from "../lib/format";
import { POSTING_STATUS_LABELS, POSTING_STATUSES } from "../lib/labels";

export function PostingsPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const status = POSTING_STATUSES.find((value) => value === params.get("status")) ?? "";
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

  const query = usePostingsList({ q, status, caregiverId: "", facilityId: "" });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const searching = q !== "" || status !== "";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Postings</h1>
      <PlacementTabs />

      <Field
        id="search"
        label="Search postings"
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
        {POSTING_STATUSES.map((value) => (
          <option key={value} value={value}>
            {POSTING_STATUS_LABELS[value]}
          </option>
        ))}
      </Select>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load postings.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">
          {searching
            ? "No postings match your search."
            : "No submissions yet. Open a caregiver and choose Submit to a facility."}
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "posting")}, newest first</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((posting) => (
              <li key={posting.id}>
                <PostingCard posting={posting} />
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