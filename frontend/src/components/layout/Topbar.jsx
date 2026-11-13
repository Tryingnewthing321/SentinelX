
import { Search, Bell, CircleUserRound, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

function Topbar() {
  const { user, logout } = useAuth();

  const handleLogout = () => {
    logout();
  };

  return (
    <header className="flex h-20 items-center justify-between border-b border-slate-800 bg-slate-950 px-8">
      <div>
        <h2 className="text-lg font-semibold text-white">
          Security Overview
        </h2>

        <p className="text-xs text-slate-500">
          Monitor and analyse your security infrastructure
        </p>
      </div>

      <div className="flex items-center gap-5">
        <button
          type="button"
          className="text-slate-400 hover:text-white"
          aria-label="Search"
        >
          <Search size={20} />
        </button>

        <button
          type="button"
          className="relative text-slate-400 hover:text-white"
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-500" />
        </button>

        <div className="flex items-center gap-3 border-l border-slate-800 pl-5">
          <CircleUserRound size={27} className="text-cyan-400" />

          <div>
            <p className="text-sm font-medium text-white">
              {user?.username || "User"}
            </p>

            <p className="text-xs text-cyan-400">
              {user?.role || "Unknown"}
            </p>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
            className="ml-2 rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut size={19} />
          </button>
        </div>
      </div>
    </header>
  );
}

export default Topbar;
