
import { useEffect, useState } from "react";
import { Users, RefreshCw, Shield, UserCheck, UserX } from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/useAuth";

const roles = ["ADMIN", "ANALYST", "VIEWER"];

function UserManagement() {
  const { user } = useAuth();

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  const fetchUsers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/users");
      setUsers(response.data.users);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const loadInitialUsers = async () => {
      try {
        const response = await api.get("/users");

        if (cancelled) return;

        setUsers(response.data.users);
      } catch (err) {
        if (cancelled) return;

        setError(
          err.response?.data?.message || "Unable to load users."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadInitialUsers();

    return () => {
      cancelled = true;
    };
  }, []);

  const updateRole = async (id, role) => {
    setError("");
    setMessage("");
    setUpdatingId(id);

    try {
      const response = await api.patch(`/users/${id}/role`, {
        role
      });

      setUsers((currentUsers) =>
        currentUsers.map((item) =>
          item.id === id ? response.data.user : item
        )
      );

      setMessage("User role updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update user role."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleStatus = async (targetUser) => {
    const newStatus = !targetUser.is_active;

    const confirmed = window.confirm(
      `Are you sure you want to ${
        newStatus ? "activate" : "deactivate"
      } ${targetUser.username}?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setUpdatingId(targetUser.id);

    try {
      const response = await api.patch(
        `/users/${targetUser.id}/status`,
        { is_active: newStatus }
      );

      setUsers((currentUsers) =>
        currentUsers.map((item) =>
          item.id === targetUser.id ? response.data.user : item
        )
      );

      setMessage("User account status updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update account status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const activeUsers = users.filter((item) => item.is_active).length;
  const inactiveUsers = users.length - activeUsers;
  const adminUsers = users.filter(
    (item) => item.role === "ADMIN" && item.is_active
  ).length;

  if (user?.role !== "ADMIN") {
    return (
      <div className="p-8 text-red-400">
        Access denied. Administrator privileges required.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 p-8 text-white">

      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage SentinelX users, roles and account access.
          </p>
        </div>

        <button
          onClick={fetchUsers}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw size={17} />
          Refresh
        </button>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-3">

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Total Users</p>
            <Users className="text-cyan-400" />
          </div>
          <p className="mt-4 text-3xl font-bold">{users.length}</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Active Users</p>
            <UserCheck className="text-emerald-400" />
          </div>
          <p className="mt-4 text-3xl font-bold">{activeUsers}</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-400">Active Administrators</p>
            <Shield className="text-amber-400" />
          </div>
          <p className="mt-4 text-3xl font-bold">{adminUsers}</p>
        </div>

      </div>

      {message && (
        <div className="mb-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
          {message}
        </div>
      )}

      {error && (
        <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950">

        <div className="border-b border-slate-800 p-5">
          <h2 className="font-semibold">Registered Users</h2>
          <p className="mt-1 text-xs text-slate-500">
            Assign roles and control account access.
          </p>
        </div>

        {loading ? (
          <div className="p-8 text-center text-slate-400">
            Loading users...
          </div>
        ) : users.length === 0 ? (
          <div className="p-8 text-center text-slate-400">
            No users found.
          </div>
        ) : (
          <table className="w-full min-w-[850px] text-left text-sm">

            <thead className="border-b border-slate-800 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-4">User</th>
                <th className="px-5 py-4">Email</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Joined</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800">

              {users.map((item) => (
                <tr key={item.id} className="hover:bg-slate-900/70">

                  <td className="px-5 py-4 font-medium text-white">
                    {item.username}
                    {item.id === user?.id && (
                      <span className="ml-2 text-xs text-cyan-400">
                        You
                      </span>
                    )}
                  </td>

                  <td className="px-5 py-4 text-slate-400">
                    {item.email}
                  </td>

                  <td className="px-5 py-4">
                    <select
                      value={item.role}
                      disabled={updatingId === item.id}
                      onChange={(e) =>
                        updateRole(item.id, e.target.value)
                      }
                      className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white disabled:opacity-50"
                    >
                      {roles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${
                        item.is_active
                          ? "bg-emerald-500/10 text-emerald-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {item.is_active ? "Active" : "Inactive"}
                    </span>
                  </td>

                  <td className="px-5 py-4 text-slate-400">
                    {new Date(item.created_at).toLocaleDateString()}
                  </td>

                  <td className="px-5 py-4">
                    <button
                      onClick={() => toggleStatus(item)}
                      disabled={
                        updatingId === item.id ||
                        item.id === user?.id
                      }
                      title={
                        item.id === user?.id
                          ? "You cannot deactivate your own account here."
                          : item.is_active
                            ? "Deactivate account"
                            : "Activate account"
                      }
                      className="flex items-center gap-2 rounded-md border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {item.is_active ? (
                        <>
                          <UserX size={15} />
                          Deactivate
                        </>
                      ) : (
                        <>
                          <UserCheck size={15} />
                          Activate
                        </>
                      )}
                    </button>
                  </td>

                </tr>
              ))}

            </tbody>
          </table>
        )}
      </div>

      <p className="mt-4 text-xs text-slate-500">
        {inactiveUsers} inactive account(s). Only administrators can manage users.
      </p>

    </div>
  );
}

export default UserManagement;
