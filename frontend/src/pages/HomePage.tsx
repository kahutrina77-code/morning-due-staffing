import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "../api/client";
import type { Page } from "../api/types";
import { useAuth } from "../auth/context";
import { LinkButton } from "../components/ui";

function StatCard({
  to,
  label,
  queryKey,
  path,
}: {
  to: string;
  label: string;
  queryKey: string[];
  path: string;
}) {
  const total = useQuery({
    queryKey,
    queryFn: async () => (await api<Page<unknown>>(path)).total,
  });

  return (
    <Link
      to={to}
      className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
    >
      <p className="text-3xl font-bold tracking-tight text-slate-900">
        {total.isSuccess ? total.data : total.isError ? "—" : "…"}
      </p>
      <p className="mt-1 text-sm text-slate-600">{label}</p>
    </Link>
  );
}

export function HomePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome, {user.full_name}</h1>
        <p className="text-slate-600">Here's where things stand.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          to="/postings?status=pending"
          label="Pending submissions"
          queryKey={["postings", "count", "pending"]}
          path="/postings?status=pending&limit=1"
        />
        <StatCard
          to="/postings?status=interview"
          label="Interviews"
          queryKey={["postings", "count", "interview"]}
          path="/postings?status=interview&limit=1"
        />
        <StatCard
          to="/assignments?status=active"
          label="Active assignments"
          queryKey={["assignments", "count", "active"]}
          path="/assignments?status=active&limit=1"
        />
        <StatCard
          to="/documents/expiring"
          label="Documents expired or expiring within 30 days"
          queryKey={["documents", "count", "expiring"]}
          path="/documents/expiring?within_days=30&limit=1"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <LinkButton to="/caregivers" variant="secondary" fullWidth>
          Find a caregiver
        </LinkButton>
        <LinkButton to="/caregivers/new" fullWidth>
          Add caregiver
        </LinkButton>
      </div>
    </div>
  );
}