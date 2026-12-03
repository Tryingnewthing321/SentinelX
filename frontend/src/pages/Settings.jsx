
import {
  UserRound,
  ShieldCheck,
  Palette,
  CalendarDays,
  LogOut,
  Monitor
} from "lucide-react";

import { useAuth } from "../context/useAuth";

function Settings() {
  const { user, logout } = useAuth();

  const formatDate = (date) => {
    if (!date) return "Unavailable";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Unavailable";
    }

    return parsedDate.toLocaleString();
  };

  const accountStatus = user?.is_active === true
    ? "Active"
    : user?.is_active === false
      ? "Inactive"
      : "Unknown";

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">

      {/* PAGE HEADER */}

      <div>
        <h1 className="text-2xl font-bold text-white">
          Settings
        </h1>

        <p className="mt-1 text-sm text-slate-400">
          Manage your account information and application preferences.
        </p>
      </div>

      {/* ACCOUNT INFORMATION */}

      <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

        <div className="flex items-center gap-3 border-b border-slate-800 p-5">

          <div className="rounded-lg bg-cyan-500/10 p-2">
            <UserRound size={21} className="text-cyan-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Account Information
            </h2>

            <p className="text-xs text-slate-500">
              Your registered account details
            </p>
          </div>

        </div>

        <div className="grid gap-6 p-5 sm:grid-cols-2">

          <AccountField
            label="Username"
            value={user?.username}
          />

          <AccountField
            label="Email Address"
            value={user?.email}
          />

          <AccountField
            label="User ID"
            value={user?.id}
            mono
          />

          <AccountField
            label="Account Role"
            value={user?.role}
          />

          <AccountField
            label="Account Status"
            value={accountStatus}
          />

          <AccountField
            label="Account Created"
            value={formatDate(user?.created_at)}
          />

        </div>

      </section>

      {/* SECURITY INFORMATION */}

      <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

        <div className="flex items-center gap-3 border-b border-slate-800 p-5">

          <div className="rounded-lg bg-emerald-500/10 p-2">
            <ShieldCheck size={21} className="text-emerald-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Account Security
            </h2>

            <p className="text-xs text-slate-500">
              Authentication and access information
            </p>
          </div>

        </div>

        <div className="space-y-4 p-5">

          <div className="flex items-center justify-between gap-4">

            <div>
              <p className="text-sm font-medium text-white">
                Authentication
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Your account is authenticated using JWT.
              </p>
            </div>

            <span className="rounded-md bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
              Enabled
            </span>

          </div>

          <div className="border-t border-slate-800 pt-4">

            <p className="text-sm font-medium text-white">
              Access Control
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Your available platform permissions are determined by your assigned role.
            </p>

          </div>

        </div>

      </section>

      {/* APPEARANCE */}

      <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

        <div className="flex items-center gap-3 border-b border-slate-800 p-5">

          <div className="rounded-lg bg-purple-500/10 p-2">
            <Palette size={21} className="text-purple-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Appearance
            </h2>

            <p className="text-xs text-slate-500">
              Application display preferences
            </p>
          </div>

        </div>

        <div className="flex items-center justify-between gap-4 p-5">

          <div className="flex items-center gap-3">

            <Monitor size={20} className="text-slate-400" />

            <div>
              <p className="text-sm font-medium text-white">
                Dark Theme
              </p>

              <p className="mt-1 text-xs text-slate-500">
                SentinelX currently uses its dark interface.
              </p>
            </div>

          </div>

          <span className="rounded-md bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-400">
            Active
          </span>

        </div>

      </section>

      {/* SESSION MANAGEMENT */}

      <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

        <div className="flex items-center gap-3 border-b border-slate-800 p-5">

          <div className="rounded-lg bg-red-500/10 p-2">
            <LogOut size={21} className="text-red-400" />
          </div>

          <div>
            <h2 className="font-semibold text-white">
              Session Management
            </h2>

            <p className="text-xs text-slate-500">
              Manage your current authenticated session
            </p>
          </div>

        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">

          <div>
            <p className="text-sm font-medium text-white">
              Sign out of SentinelX
            </p>

            <p className="mt-1 text-xs text-slate-500">
              End your current session and return to the login page.
            </p>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
          >
            <LogOut size={16} />
            Logout
          </button>

        </div>

      </section>

      {/* FOOTER */}

      <div className="flex items-center gap-2 text-xs text-slate-500">
        <CalendarDays size={14} />
        SentinelX Security Operations Platform
      </div>

    </div>
  );
}

function AccountField({ label, value, mono = false }) {
  return (
    <div className="min-w-0">

      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <p className={`mt-2 break-all text-sm text-slate-200 ${
        mono ? "font-mono text-xs" : ""
      }`}>
        {value || "Unavailable"}
      </p>

    </div>
  );
}

export default Settings;
