import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listFacilities, type Facility } from "../api/facilities";
import { Badge } from "../components/Badge";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { errorText } from "../lib/errors";
import { formatPhone, plural } from "../lib/format";
import { FACILITY_TYPE_LABELS, FACILITY_TYPES } from "../lib/labels";

function FacilityCard({ facility }: { facility: Facility }) {
  return (
    <Link
      to={`/facilities/${facility.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">{facility.name}</p>
          <p className="text-sm text-slate-600">
            {FACILITY_TYPE_LABELS[facility.facility_type]} · {facility.city}
          </p>
          <p className="text-sm text-slate-600">
            {facility.manager_name} · {formatPhone(facility.phone)}
          </p>
        </div>
        {facility.status === "inactive" && <Badge>Inactive</Badge>}
      </div>
    </Link>
  );
}

export function FacilitiesPage() {
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const facilityType = FACILITY_TYPES.find((value) => value === params.get("type")) ?? "";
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
    queryKey: ["facilities", "list", q, facilityType, status],
    queryFn: ({ pageParam }) =>
      listFacilities({ q, facilityType, status: status === "all" ? "" : status }, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((count, page) => count + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    placeholderData: keepPreviousData,
  });

  const items = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;
  const searching = q !== "" || facilityType !== "" || status !== "active";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Facilities</h1>
        <LinkButton to="/facilities/new">Add</LinkButton>
      </div>

      <Field
        id="search"
        label="Search facilities"
        hideLabel
        type="search"
        inputMode="search"
        placeholder="Search by name or city"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => setFilter("q", event.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select
          id="type"
          label="Type"
          hideLabel
          value={facilityType}
          onChange={(event) => setFilter("type", event.target.value)}
        >
          <option value="">All types</option>
          {FACILITY_TYPES.map((value) => (
            <option key={value} value={value}>
              {FACILITY_TYPE_LABELS[value]}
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
          <ErrorNote>{errorText(query.error, "Couldn't load facilities.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="space-y-4 py-8 text-center">
          <p className="text-slate-600">
            {searching ? "No facilities match your search." : "No facilities yet."}
          </p>
          {!searching && <LinkButton to="/facilities/new">Add the first facility</LinkButton>}
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "facility", "facilities")}</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((facility) => (
              <li key={facility.id}>
                <FacilityCard facility={facility} />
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