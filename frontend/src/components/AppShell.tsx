import { NavLink, Outlet } from "react-router";

const items = [
  { to: "/", label: "Home", end: true },
  { to: "/caregivers", label: "Caregivers", end: false },
  { to: "/facilities", label: "Facilities", end: false },
  { to: "/postings", label: "Postings", end: false },
  { to: "/account", label: "Account", end: false },
];


export function AppShell() {
  return (
    <div className="min-h-dvh bg-slate-50 md:flex">
      <aside className="hidden md:flex md:w-56 md:shrink-0 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        <div className="px-5 py-6 text-lg font-bold tracking-tight text-teal-800">Morning Due</div>
        <nav className="flex flex-col gap-1 px-3">
          {items.map((item) => (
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
        {items.map((item) => (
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