import { Link, useSearchParams } from "react-router";
import { PostingStatusBadge } from "../components/Badge";
import { Button, ErrorNote, Field, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { usePostingsList } from "../hooks/usePostingsList";
import { errorText } from "../lib/errors";
import { formatDateTime, plural } from "../lib/format";

export function FeeNewPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const status = params.get("status") === "ended" ? "ended" : "hired";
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

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Link to="/fees" className="text-sm font-medium text-teal-700">
          ← Fees
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Record a fee</h1>
        <p className="text-sm text-slate-600">
          Choose the placement the fee is for. A placement that already has a fee opens that fee.
        </p>
      </div>

      <Field
        id="search"
        label="Search placements"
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
        label="Placement status"
        hideLabel
        value={status}
        onChange={(event) => setFilter("status", event.target.value === "ended" ? "ended" : "")}
      >
        <option value="hired">Hired (still working)</option>
        <option value="ended">Ended</option>
      </Select>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load placements.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">No placements to show here.</p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "placement")}</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((posting) => (
              <li key={posting.id}>
                <Link
                  to={`/postings/${posting.id}/fee`}
                  className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">
                        {posting.caregiver.full_name}
                      </p>
                      <p className="truncate text-sm text-slate-600">{posting.facility.name}</p>
                      <p className="text-sm text-slate-600">
                        Submitted {formatDateTime(posting.submitted_at)}
                      </p>
                    </div>
                    <PostingStatusBadge status={posting.status} />
                  </div>
                </Link>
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