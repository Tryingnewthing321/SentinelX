
import {
  Shield,
  LayoutDashboard,
  Activity,
  Bell,
  Network,
  Settings,
  ChevronLeft,
  ChartNoAxesCombined,
  Users
} from "lucide-react";

import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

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
  }
];

function Sidebar() {
  const { user } = useAuth();

  const visibleNavigation = navigation.filter((item) =>
    item.roles.includes(user?.role)
  );

  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-300">

      <div className="flex h-20 items-center gap-3 border-b border-slate-800 px-6">
        <div className="rounded-lg bg-cyan-500/10 p-2">
          <Shield size={25} className="text-cyan-400" />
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

      <div className="px-4 py-6">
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

      <div className="mt-auto border-t border-slate-800 p-4">
        <div className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-400">
          <Settings size={19} />
          Settings
        </div>

        <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-900 p-3">
          <div>
            <p className="text-sm font-medium text-white">
              SentinelX
            </p>

            <p className="text-xs text-slate-500">
              {user?.role || "Security Platform"}
            </p>
          </div>

          <ChevronLeft size={17} className="text-slate-500" />
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
