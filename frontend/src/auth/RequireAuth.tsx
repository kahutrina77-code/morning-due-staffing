import type { ReactNode } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { Button } from "../components/ui";
import { useAuth } from "./context";

function Centered({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 px-4 text-slate-700">
      {children}
    </main>
  );
}

export function RequireAuth() {
  const { user, loading, loadFailed, reload } = useAuth();
  const location = useLocation();

  if (loading) return <Centered>Loading...</Centered>;

  if (!user && loadFailed) {
    return (
      <Centered>
        <p>Can't reach the server.</p>
        <Button fullWidth={false} onClick={reload}>
          Try again
        </Button>
      </Centered>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (user.must_change_password && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  if (
    !user.must_change_password &&
    user.must_setup_mfa &&
    location.pathname !== "/security/two-step"
  ) {
    return <Navigate to="/security/two-step" replace />;
  }

  return <Outlet />;
}