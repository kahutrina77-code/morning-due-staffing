import { Outlet } from "react-router";
import { LinkButton } from "../components/ui";
import { useAuth } from "./context";

export function RequireOwner() {
  const { user } = useAuth();

  if (user?.role !== "owner") {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Owner only</h1>
        <p className="text-slate-600">This area is only available to the agency owner.</p>
        <LinkButton to="/" variant="secondary">
          Back to home
        </LinkButton>
      </div>
    );
  }

  return <Outlet />;
}