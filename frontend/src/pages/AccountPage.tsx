import { Link } from "react-router";
import { useAuth } from "../auth/context";
import { Button, LinkButton } from "../components/ui";

export function AccountPage() {
  const { user, logout } = useAuth();
  if (!user) return null;

  return (
    <div className="max-w-md space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account</h1>

      <dl className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div>
          <dt className="text-slate-500">Name</dt>
          <dd className="font-medium text-slate-900">{user.full_name}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Email</dt>
          <dd className="font-medium text-slate-900">{user.email}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Role</dt>
          <dd className="font-medium capitalize text-slate-900">{user.role}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Two-step sign-in</dt>
          <dd className="font-medium text-slate-900">{user.totp_enabled ? "On" : "Off"}</dd>
        </div>
      </dl>

      <div className="space-y-3">
        {!user.totp_enabled && (
          <LinkButton to="/security/two-step" fullWidth>
            Set up two-step sign-in
          </LinkButton>
        )}
        <Link
          to="/change-password"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-800 hover:bg-slate-50"
        >
          Change password
        </Link>
        <Button variant="secondary" onClick={() => void logout()}>
          Sign out
        </Button>
      </div>
    </div>
  );
}