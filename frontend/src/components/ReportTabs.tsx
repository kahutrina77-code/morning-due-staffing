import { NavLink } from "react-router";
import { useAuth } from "../auth/context";

const tabs = [
  { to: "/reports", label: "Placements" },
  { to: "/reports/revenue", label: "Revenue" },
];

export function ReportTabs({ month }: { month: string }) {
  const { user } = useAuth();
  if (user?.role !== "owner") return null;

  return (
    <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-center text-sm font-semibold">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={{ pathname: tab.to, search: `?month=${month}` }}
          end
          className={({ isActive }) =>
            `rounded-md py-2 ${isActive ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"}`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </div>
  );
}