import { useAuth } from "../auth/context";

export function HomePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome, {user.full_name}</h1>
      <p className="text-slate-600">
        You're signed in as <span className="font-semibold">{user.role}</span>.
      </p>
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        Caregiver search and posting history are coming next.
      </div>
    </div>
  );
}