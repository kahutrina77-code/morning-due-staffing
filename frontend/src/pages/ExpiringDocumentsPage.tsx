import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { documentDownloadUrl, listExpiring, type DocumentWithCaregiver } from "../api/documents";
import { ExpiryBadge } from "../components/Badge";
import { Button, ErrorNote, LinkButton, Select } from "../components/ui";
import { errorText } from "../lib/errors";
import { formatDate, plural } from "../lib/format";
import { DOCUMENT_TYPE_LABELS } from "../lib/labels";

const WINDOWS = [
  { value: "0", label: "Expired, or expires today" },
  { value: "30", label: "Within 30 days" },
  { value: "60", label: "Within 60 days" },
  { value: "90", label: "Within 90 days" },
];

function ExpiringCard({ document }: { document: DocumentWithCaregiver }) {
  const typeLabel = DOCUMENT_TYPE_LABELS[document.doc_type];
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/caregivers/${document.caregiver.id}`}
            className="block truncate font-semibold text-teal-700"
          >
            {document.caregiver.full_name}
          </Link>
          <p className="truncate text-sm font-medium text-slate-900">{document.label ?? typeLabel}</p>
          <p className="text-sm text-slate-600">
            {document.label ? `${typeLabel} · ` : ""}
            Expires {formatDate(document.expires_on)}
          </p>
        </div>
        <ExpiryBadge status={document.expiry_status} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <LinkButton to={`/caregivers/${document.caregiver.id}`} variant="secondary" fullWidth>
          Open caregiver
        </LinkButton>
        <a
          href={documentDownloadUrl(document.id)}
          className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50"
        >
          Download
        </a>
      </div>
    </div>
  );
}

export function ExpiringDocumentsPage() {
  const [params, setParams] = useSearchParams();
  const days = WINDOWS.find((option) => option.value === params.get("days"))?.value ?? "30";

  const query = useInfiniteQuery({
    queryKey: ["documents", "expiring", days],
    queryFn: ({ pageParam }) => listExpiring(Number(days), pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Link to="/" className="text-sm font-medium text-teal-700">
          ← Home
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Expiring documents</h1>
        <p className="text-sm text-slate-600">
          Active caregivers only. Archived documents aren't listed.
        </p>
      </div>

      <Select
        id="window"
        label="Window"
        hideLabel
        value={days}
        onChange={(event) => setParams({ days: event.target.value }, { replace: true })}
      >
        {WINDOWS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </Select>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load the documents.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">Nothing is expiring in this window.</p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "document")}, soonest first</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((document) => (
              <li key={document.id}>
                <ExpiringCard document={document} />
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