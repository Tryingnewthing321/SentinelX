
import { useCallback, useEffect, useState } from "react";

import {
  Activity,
  AlertTriangle,
  ShieldCheck,
  Clock,
  RefreshCw
} from "lucide-react";

import api from "../services/api";
import StatCard from "../components/dashboard/StatCard";
import RecentAlerts from "../components/dashboard/RecentAlerts";
import socket from "../services/socket";

// Normalize API event responses
function getEventList(response) {
  const data = response.data;

  if (Array.isArray(data)) {
    return data;
  }

  return Array.isArray(data?.events) ? data.events : [];
}

// Merge API data with existing real-time data.
// Existing entries take precedence to preserve newer Socket.IO updates.
function mergeEvents(apiEvents, currentEvents) {
  const merged = new Map();

  apiEvents.forEach((event) => {
    merged.set(event.id, event);
  });

  currentEvents.forEach((event) => {
    merged.set(event.id, {
      ...merged.get(event.id),
      ...event
    });
  });

  return Array.from(merged.values()).slice(-100).reverse();
}

function mergeAlerts(apiAlerts, currentAlerts) {
  const merged = new Map();

  apiAlerts.forEach((alert) => {
    merged.set(alert.id, alert);
  });

  currentAlerts.forEach((alert) => {
    merged.set(alert.id, {
      ...merged.get(alert.id),
      ...alert
    });
  });

  return Array.from(merged.values()).slice(-100).reverse();
}

function Dashboard() {
  const [alerts, setAlerts] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Fetch dashboard data
  const fetchDashboardData = useCallback(async () => {
    setError("");

    try {
      const [alertResponse, eventResponse] = await Promise.all([
        api.get("/alerts"),
        api.get("/events")
      ]);

      const apiAlerts = Array.isArray(alertResponse.data?.alerts)
        ? alertResponse.data.alerts
        : [];

      const apiEvents = getEventList(eventResponse);

      // Preserve real-time updates received while requests were running.
      setAlerts((currentAlerts) =>
        mergeAlerts(apiAlerts, currentAlerts)
      );

      setEvents((currentEvents) =>
        mergeEvents(apiEvents, currentEvents)
      );

      return true;
    } catch (err) {
      console.error("Dashboard API error:", err);
      setError("Unable to load dashboard data. Please try again.");
      return false;
    }
  }, []);

  // Initial loading and Socket.IO listeners
  useEffect(() => {
    let cancelled = false;

    const handleNewEvent = (newEvent) => {
      if (!newEvent?.id) return;

      setEvents((previousEvents) => {
        const exists = previousEvents.some(
          (event) => event.id === newEvent.id
        );

        if (exists) {
          return previousEvents;
        }

        return [newEvent, ...previousEvents].slice(0, 100);
      });
    };

    const handleNewAlert = (newAlert) => {
      if (!newAlert?.id) return;

      setAlerts((previousAlerts) => {
        const exists = previousAlerts.some(
          (alert) => alert.id === newAlert.id
        );

        if (exists) {
          return previousAlerts.map((alert) =>
            alert.id === newAlert.id
              ? { ...alert, ...newAlert }
              : alert
          );
        }

        return [newAlert, ...previousAlerts].slice(0, 100);
      });
    };

    // Register listeners before fetching initial data.
    socket.on("new_security_event", handleNewEvent);
    socket.on("new_security_alert", handleNewAlert);

    const initializeDashboard = async () => {
      await fetchDashboardData();

      if (!cancelled) {
        setLoading(false);
      }
    };

    initializeDashboard();

    return () => {
      cancelled = true;

      socket.off("new_security_event", handleNewEvent);
      socket.off("new_security_alert", handleNewAlert);
    };
  }, [fetchDashboardData]);

  // Manual dashboard refresh
  const handleRefresh = async () => {
    if (refreshing) return;

    setRefreshing(true);

    try {
      await fetchDashboardData();
    } finally {
      setRefreshing(false);
    }
  };

  // Dashboard metrics
  const openAlerts = alerts.filter(
    (alert) => alert.status === "OPEN"
  ).length;

  const highAlerts = alerts.filter(
    (alert) =>
      alert.severity === "HIGH" &&
      alert.status !== "RESOLVED"
  ).length;

  const resolvedAlerts = alerts.filter(
    (alert) => alert.status === "RESOLVED"
  ).length;

  if (loading) {
    return (
      <div className="p-8 text-slate-300">
        Loading security dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-8 p-4 sm:p-6 lg:p-8">

      {/* Dashboard heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Security Overview
          </h1>

          <p className="mt-1 text-sm text-slate-400">
            Monitor your security infrastructure and threats.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={refreshing ? "animate-spin" : ""}
          />

          {refreshing ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400"
        >
          {error}
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Events"
          value={events.length}
          description="Events returned by the API"
          icon={Activity}
          color="text-cyan-400"
        />

        <StatCard
          title="Open Alerts"
          value={openAlerts}
          description="Alerts requiring investigation"
          icon={AlertTriangle}
          color="text-red-400"
        />

        <StatCard
          title="High Severity"
          value={highAlerts}
          description="Unresolved HIGH severity alerts"
          icon={ShieldCheck}
          color="text-orange-400"
        />

        <StatCard
          title="Resolved Alerts"
          value={resolvedAlerts}
          description="Previously resolved alerts"
          icon={Clock}
          color="text-emerald-400"
        />

      </div>

      {/* Recent security alerts */}
      <RecentAlerts alerts={alerts} />

    </div>
  );
}

export default Dashboard;
