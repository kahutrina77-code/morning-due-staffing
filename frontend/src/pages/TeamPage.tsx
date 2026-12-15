import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { listUsers, type TeamUser } from "../api/users";
import { useAuth } from "../auth/context";
import { Badge } from "../components/Badge";
import { Button, ErrorNote, Field, LinkButton, Select } from "../components/ui";
import { useDebounce } from "../hooks/useDebounce";
import { errorText } from "../lib/errors";
import { plural } from "../lib/format";

function TeamCard({ person, isSelf }: { person: TeamUser; isSelf: boolean }) {
  return (
    <Link
      to={`/team/${person.id}`}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-slate-900">{person.full_name}</p>
          <p className="truncate text-sm text-slate-600">{person.email}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge tone={person.role === "owner" ? "blue" : "gray"}>
            {person.role === "owner" ? "Owner" : "Staff"}
          </Badge>
          {isSelf && <Badge tone="green">You</Badge>}
          {!person.is_active && <Badge tone="red">Inactive</Badge>}
          {person.is_locked && <Badge tone="amber">Locked</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function TeamPage() {
  const { user: me } = useAuth();
  const [params, setParams] = useSearchParams();

  const text = params.get("q") ?? "";
  const role = params.get("role") === "owner" || params.get("role") === "staff" ? params.get("role") ?? "" : "";
  const rawStatus = params.get("status");
  const status = rawStatus === "inactive" || rawStatus === "all" ? rawStatus : "active";
  const isActive = status === "active" ? "true" : status === "inactive" ? "false" : "";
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
    queryKey: ["team", "list", q, role, isActive],
    queryFn: ({ pageParam }) => listUsers({ q, role, isActive }, pageParam),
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
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team</h1>
        <LinkButton to="/team/new">Add</LinkButton>
      </div>

      <Field
        id="search"
        label="Search team"
        hideLabel
        type="search"
        inputMode="search"
        placeholder="Search by name or email"
        autoComplete="off"
        maxLength={100}
        value={text}
        onChange={(event) => setFilter("q", event.target.value)}
      />

      <div className="grid grid-cols-2 gap-3">
        <Select
          id="role"
          label="Role"
          hideLabel
          value={role}
          onChange={(event) => setFilter("role", event.target.value)}
        >
          <option value="">All roles</option>
          <option value="owner">Owners</option>
          <option value="staff">Staff</option>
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
          <ErrorNote>{errorText(query.error, "Couldn't load the team.")}</ErrorNote>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="py-8 text-center text-slate-600">No one matches your search.</p>
      ) : (
        <>
          <p className="text-sm text-slate-500">{plural(total, "person", "people")}</p>
          <ul className={`space-y-3 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
            {items.map((person) => (
              <li key={person.id}>
                <TeamCard person={person} isSelf={me?.id === person.id} />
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