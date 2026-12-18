import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listAudit, type AuditAction, type AuditEntry } from "../api/audit";
import { Badge, type Tone } from "../components/Badge";
import { Button, ErrorNote, Field, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTIONS,
  AUDIT_TABLE_LABELS,
  AUDIT_TABLES,
  fieldLabel,
  formatValue,
  shortId,
  tableLabel,
} from "../lib/audit";
import { errorText } from "../lib/errors";
import { formatDateTime, plural } from "../lib/format";

const ACTION_TONES: Record<AuditAction, Tone> = {
  INSERT: "green",
  UPDATE: "blue",
  DELETE: "red",
};

function EntryCard({ entry }: { entry: AuditEntry }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900">{tableLabel(entry.table_name)}</p>
          <p className="text-xs text-slate-500">Record {shortId(entry.row_id)}</p>
          <p className="text-sm text-slate-600">{formatDateTime(entry.changed_at)}</p>
          <p className="text-sm text-slate-600">
            By {entry.changed_by_name ?? "the system or a script"}
          </p>
        </div>
        <Badge tone={ACTION_TONES[entry.action]}>{AUDIT_ACTION_LABELS[entry.action]}</Badge>
      </div>

      {entry.action === "UPDATE" ? (
        <ul className="mt-3 space-y-1 text-sm">
          {entry.changes.map((change) => (
            <li key={change.field} className="break-words">
              <span className="font-medium text-slate-900">{fieldLabel(change.field)}:</span>{" "}
              <span className="text-slate-600">{formatValue(change.old)}</span>
              {" → "}
              <span className="font-medium text-slate-900">{formatValue(change.new)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-teal-700">Show details</summary>
          <dl className="mt-2 space-y-1">
            {entry.changes.map((change) => (
              <div key={change.field}>
                <dt className="text-slate-500">{fieldLabel(change.field)}</dt>
                <dd className="break-words font-medium text-slate-900">
                  {formatValue(entry.action === "DELETE" ? change.old : change.new)}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <Link
        to={`/audit?row=${encodeURIComponent(entry.row_id)}`}
        className="mt-3 inline-block text-sm font-semibold text-teal-700 underline"
      >
        See this record's history
      </Link>
    </div>
  );
}

export function AuditPage() {
  const [params, setParams] = useSearchParams();

  const tableName = AUDIT_TABLES.find((value) => value === params.get("table")) ?? "";
  const action = AUDIT_ACTIONS.find((value) => value === params.get("action")) ?? "";
  const rowText = params.get("row") ?? "";
  const rowId = useDebounce(rowText.trim(), 300);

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
    queryKey: ["audit", "list", tableName, action, rowId],
    queryFn: ({ pageParam }) => listAudit({ tableName, action, rowId }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
    staleTime: 0,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Link to="/" className="text-sm font-medium text-teal-700">
          ← Home
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Audit log</h1>
        <p className="text-sm text-slate-600">
          Every change to caregivers, facilities, postings, assignments, fees, payments, documents
          and team accounts. Passwords and two-step secrets are never recorded, and entries can't
          be edited or deleted.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Select
          id="table"
          label="What changed"
          hideLabel
          value={tableName}
          onChange={(event) => setFilter("table", event.target.value)}
        >
          <option value="">All records</option>
          {AUDIT_TABLES.map((value) => (
            <option key={value} value={value}>
              {AUDIT_TABLE_LABELS[value]}
            </option>
          ))}
        </Select>
        <Select
          id="action"
          label="Kind of change"
          hideLabel
          value={action}
          onChange={(event) => setFilter("action", event.target.value)}
        >
          <option value="">All changes</option>
          {AUDIT_ACTIONS.map((value) => (
            <option key={value} value={value}>
              {AUDIT_ACTION_LABELS[value]}
            </option>
          ))}
        </Select>
      </div>

      <Field
        id="row"
        label="Record id"
        hideLabel
        placeholder="Record id (use “See this record's history”)"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={64}
        value={rowText}
        onChange={(event) => setFilter("row", event.target.value)}
      />

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load the audit log.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">No entries match.</p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "entry", "entries")}, newest first</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((entry) => (
              <li key={entry.id}>
                <EntryCard entry={entry} />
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