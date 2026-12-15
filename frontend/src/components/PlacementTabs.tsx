import { NavLink } from "react-router";

const tabs = [
  { to: "/postings", label: "Submissions" },
  { to: "/assignments", label: "Assignments" },
];

export function PlacementTabs() {
  return (
    <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-center text-sm font-semibold">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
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