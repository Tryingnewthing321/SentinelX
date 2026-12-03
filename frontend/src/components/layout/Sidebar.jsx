
import {
  Shield,
  LayoutDashboard,
  Activity,
  Bell,
  Network,
  Settings,
  ChevronLeft,
  ChartNoAxesCombined,
  Users,
  X
} from "lucide-react";

import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/useAuth";

// ======================================================
// SIDEBAR NAVIGATION
// ======================================================

const navigation = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    path: "/",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  },
  {
    name: "Security Events",
    icon: Activity,
    path: "/events",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  },
  {
    name: "Security Analytics",
    icon: ChartNoAxesCombined,
    path: "/analytics",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  },
  {
    name: "Alerts",
    icon: Bell,
    path: "/alerts",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  },
  {
    name: "Network Activity",
    icon: Network,
    path: "/network",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  },
  {
    name: "User Management",
    icon: Users,
    path: "/users",
    roles: ["ADMIN"]
  },
  {
    name: "Settings",
    icon: Settings,
    path: "/settings",
    roles: ["ADMIN", "ANALYST", "VIEWER"]
  }
];

// ======================================================
// SIDEBAR COMPONENT
// ======================================================

function Sidebar({ mobileOpen, onClose }) {
  const { user } = useAuth();

  // Display navigation items according to user role
  const visibleNavigation = navigation.filter((item) =>
    item.roles.includes(user?.role)
  );

  return (
    <aside
      id="sentinelx-sidebar"
      className={`fixed inset-y-0 left-0 z-50 flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-300 transition-transform duration-200 ease-in-out md:sticky md:top-0 md:z-auto md:translate-x-0 ${
        mobileOpen
          ? "translate-x-0"
          : "-translate-x-full"
      }`}
    >

      {/* ==================================================
          BRAND
      ================================================== */}

      <div className="flex h-20 shrink-0 items-center justify-between gap-3 border-b border-slate-800 px-6">

        <div className="flex items-center gap-3">

          <div className="rounded-lg bg-cyan-500/10 p-2">
            <Shield
              size={25}
              className="text-cyan-400"
            />
          </div>

          <div>
            <h1 className="text-xl font-bold tracking-wide text-white">
              Sentinel<span className="text-cyan-400">X</span>
            </h1>

            <p className="text-xs text-slate-500">
              Security Operations
            </p>
          </div>

        </div>

        {/* Mobile close button */}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white md:hidden"
        >
          <X size={20} />
        </button>

      </div>

      {/* ==================================================
          NAVIGATION
      ================================================== */}

      <div className="flex-1 overflow-y-auto px-4 py-6">

        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Monitoring
        </p>

        <nav className="space-y-1">

          {visibleNavigation.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.name}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                    isActive
                      ? "bg-cyan-500/10 text-cyan-400"
                      : "text-slate-400 hover:bg-slate-900 hover:text-white"
                  }`
                }
              >
                <Icon size={19} />

                {item.name}
              </NavLink>
            );
          })}

        </nav>

      </div>

      {/* ==================================================
          SIDEBAR FOOTER
      ================================================== */}

      <div className="shrink-0 border-t border-slate-800 p-4">

        <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-900 p-3">

          <div>
            <p className="text-sm font-medium text-white">
              SentinelX
            </p>

            <p className="text-xs text-slate-500">
              {user?.role || "Security Platform"}
            </p>
          </div>

          <ChevronLeft
            size={17}
            className="text-slate-500"
          />

        </div>

      </div>

    </aside>
  );
}

export default Sidebar;
