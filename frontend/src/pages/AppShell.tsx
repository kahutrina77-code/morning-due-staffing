import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth/context";

interface Item {
  to: string;
  label: string;
  end: boolean;
}

const HOME: Item = { to: "/", label: "Home", end: true };
const CAREGIVERS: Item = { to: "/caregivers", label: "Caregivers", end: false };
const FACILITIES: Item = { to: "/facilities", label: "Facilities", end: false };
const POSTINGS: Item = { to: "/postings", label: "Postings", end: false };
const REPORTS: Item = { to: "/reports", label: "Reports", end: false };
const FEES: Item = { to: "/fees", label: "Fees", end: false };
const TEAM: Item = { to: "/team", label: "Team", end: false };
const AUDIT: Item = { to: "/audit", label: "Audit log", end: false };
const ACCOUNT: Item = { to: "/account", label: "Account", end: false };

// Five tabs fit a phone. Reports, Fees and Team are reached from Home.
const mobileItems = [HOME, CAREGIVERS, FACILITIES, POSTINGS, ACCOUNT];

export function AppShell() {
  const { user } = useAuth();
  const isOwner = user?.role === "owner";
  const sideItems = [
    HOME,
    CAREGIVERS,
    FACILITIES,
    POSTINGS,
    REPORTS,
    ...(isOwner ? [FEES, TEAM, AUDIT] : []),
    ACCOUNT,
  ];

  return (
    <div className="min-h-dvh bg-slate-50 md:flex">
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        <div className="px-5 py-6 text-lg font-bold tracking-tight text-teal-800">Morning Due</div>
        <nav className="flex flex-col gap-1 px-3">
          {sideItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `block rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive ? "bg-teal-50 text-teal-800" : "text-slate-700 hover:bg-slate-100"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-1 flex-col">
        <header className="sticky top-0 z-10 border-b border-slate-200 bg-white pt-[env(safe-area-inset-top)] md:hidden">
          <div className="px-4 py-3 text-base font-bold tracking-tight text-teal-800">Morning Due</div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-28 md:p-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {mobileItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex flex-1 items-center justify-center py-4 text-xs font-semibold ${
                isActive ? "text-teal-700" : "text-slate-500"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}