import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listCaregivers } from "../api/caregivers";
import type { Caregiver } from "../api/types";
import { Badge } from "../components/Badge";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { errorText } from "../lib/errors";
import { formatPhone, plural } from "../lib/format";
import { CREDENTIALS } from "../lib/labels";

function CaregiverCard({ caregiver }: { caregiver: Caregiver }) {
  return (
    <Link
      to={`/caregivers/${caregiver.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">{caregiver.full_name}</p>
          <p className="text-sm text-slate-600">
            {caregiver.city} · {plural(caregiver.experience_years, "yr")} experience
          </p>
          <p className="text-sm text-slate-600">{formatPhone(caregiver.phone)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone="blue">{caregiver.credential}</Badge>
          {caregiver.status === "inactive" && <Badge>Inactive</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function CaregiversPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const credential = CREDENTIALS.find((value) => value === params.get("credential")) ?? "";
  const rawStatus = params.get("status");
  const status = rawStatus === "inactive" || rawStatus === "all" ? rawStatus : "active";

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
    queryKey: ["caregivers", "list", q, credential, status],
    queryFn: ({ pageParam }) =>
      listCaregivers({ q, credential, status: status === "all" ? "" : status }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const searching = q !== "" || credential !== "" || status !== "active";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Caregivers</h1>
        <LinkButton to="/caregivers/new">Add</LinkButton>
      </div>

      <Field
        id="search"
        label="Search caregivers"
        hideLabel
        type="search"
        inputMode="search"
        placeholder="Search by name or phone"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => setFilter("q", event.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select
          id="credential"
          label="Credential"
          hideLabel
          value={credential}
          onChange={(event) => setFilter("credential", event.target.value)}
        >
          <option value="">All credentials</option>
          {CREDENTIALS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
        <Select
          id="status"
          label="Status"
          hideLabel
          value={status}
          onChange={(event) => setFilter("status", event.target.value)}
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="all">All</option>
        </Select>
      </div>

      {query.isPending ? (
        <p className="py-8 text-center text-slate-600">Loading...</p>
      ) : query.isError ? (
        <div className="space-y-3">
          <ErrorNote>{errorText(query.error, "Couldn't load caregivers.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-slate-600">
            {searching ? "No caregivers match your search." : "No caregivers yet."}
          </p>
          {!searching && <LinkButton to="/caregivers/new">Add the first caregiver</LinkButton>}
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "caregiver")}</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((caregiver) => (
              <li key={caregiver.id}>
                <CaregiverCard caregiver={caregiver} />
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