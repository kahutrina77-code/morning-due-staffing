import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listFees, type Fee } from "../api/fees";
import { Badge } from "../components/Badge";
import { FeeStatusBadge } from "../components/FeeBadge";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { errorText } from "../lib/errors";
import { PAYMENT_STATUS_LABELS, PAYMENT_STATUSES } from "../lib/fees";
import { formatDate, plural } from "../lib/format";
import { formatMoney } from "../lib/money";
import { todayPacific } from "../lib/time";

function FeeCard({ fee }: { fee: Fee }) {
  return (
    <Link
      to={`/fees/${fee.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">
            {fee.posting.caregiver.full_name}
          </p>
          <p className="truncate text-sm text-slate-600">{fee.posting.facility.name}</p>
          <p className="text-sm text-slate-600">
            {formatMoney(fee.agreed_amount)} agreed · {formatMoney(fee.balance)} owed
          </p>
          {fee.due_date && <p className="text-sm text-slate-600">Due {formatDate(fee.due_date)}</p>}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <FeeStatusBadge status={fee.payment_status} />
          {fee.is_overdue && <Badge tone="red">Overdue</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function FeesPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const status = PAYMENT_STATUSES.find((value) => value === params.get("status")) ?? "";
  const overdue = params.get("overdue") === "1";
  const followup = params.get("followup") === "1";
  const followupDueBy = followup ? todayPacific() : "";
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
    queryKey: ["fees", "list", q, status, overdue, followupDueBy],
    queryFn: ({ pageParam }) =>
      listFees({ q, status, overdue, followupDueBy, postingId: "" }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const searching = q !== "" || status !== "" || overdue || followup;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Fees</h1>
        <LinkButton to="/fees/new">Add</LinkButton>
      </div>

      <Field
        id="search"
        label="Search fees"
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
        label="Payment status"
        hideLabel
        value={status}
        onChange={(event) => setFilter("status", event.target.value)}
      >
        <option value="">All payment statuses</option>
        {PAYMENT_STATUSES.map((value) => (
          <option key={value} value={value}>
            {PAYMENT_STATUS_LABELS[value]}
          </option>
        ))}
      </Select>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={overdue}
            onChange={(event) => setFilter("overdue", event.target.checked ? "1" : "")}
            className="h-5 w-5 accent-teal-700"
          />
          Overdue only
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={followup}
            onChange={(event) => setFilter("followup", event.target.checked ? "1" : "")}
            className="h-5 w-5 accent-teal-700"
          />
          Follow-up due
        </label>
      </div>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load fees.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-slate-600">
            {searching ? "No fees match your search." : "No fees recorded yet."}
          </p>
          {!searching && <LinkButton to="/fees/new">Record the first fee</LinkButton>}
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "fee")}, soonest due first</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((fee) => (
              <li key={fee.id}>
                <FeeCard fee={fee} />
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