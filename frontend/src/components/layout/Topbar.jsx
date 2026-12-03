
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";

import {
  Search,
  Bell,
  CircleUserRound,
  LogOut,
  Menu,
  X,
  ShieldAlert,
  Clock,
  LoaderCircle
} from "lucide-react";

import { useAuth } from "../../context/useAuth";
import api from "../../services/api";
import socket from "../../services/socket";

const pageTitles = {
  "/": {
    title: "Security Overview",
    description: "Monitor and analyse your security infrastructure"
  },
  "/events": {
    title: "Security Events",
    description: "Monitor and investigate security events"
  },
  "/alerts": {
    title: "Security Alerts",
    description: "Review and manage detected security threats"
  },
  "/analytics": {
    title: "Security Analytics",
    description: "Analyse security activity and threat patterns"
  },
  "/network": {
    title: "Network Activity",
    description: "Monitor network events and traffic activity"
  },
  "/users": {
    title: "User Management",
    description: "Manage users, roles and account access"
  }
};

const severityStyles = {
  CRITICAL: "text-red-400 bg-red-500/10",
  HIGH: "text-orange-400 bg-orange-500/10",
  MEDIUM: "text-amber-400 bg-amber-500/10",
  LOW: "text-cyan-400 bg-cyan-500/10"
};

const formatDate = (date) => {
  if (!date) return "Unknown time";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown time";
  }

  return parsedDate.toLocaleString();
};

function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const location = useLocation();

  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchEvents, setSearchEvents] = useState([]);
  const [searchAlerts, setSearchAlerts] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [alerts, setAlerts] = useState([]);
  const [unreadIds, setUnreadIds] = useState([]);

  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationError, setNotificationError] = useState("");

  const initialLoadComplete = useRef(false);
  const pendingAlerts = useRef([]);

  const searchInputRef = useRef(null);

  const currentPage =
    pageTitles[location.pathname] ||
    (location.pathname.startsWith("/alerts/")
      ? {
          title: "Alert Details",
          description: "Investigate security alert information"
        }
      : {
          title: "SentinelX",
          description: "Security Operations Platform"
        });

  // ======================================================
  // LOGOUT
  // ======================================================

  const handleLogout = () => {
    logout();
  };

  // ======================================================
  // NOTIFICATION INITIALIZATION AND SOCKET.IO
  // ======================================================

  useEffect(() => {
    let cancelled = false;

    const handleNewAlert = (newAlert) => {
      if (!newAlert?.id) return;

      // Buffer incoming alerts until the initial API request
      // establishes which alerts already existed.
      if (!initialLoadComplete.current) {
        pendingAlerts.current.push(newAlert);
        return;
      }

      setAlerts((previousAlerts) => {
        const existingAlert = previousAlerts.some(
          (alert) => alert.id === newAlert.id
        );

        if (existingAlert) {
          return previousAlerts.map((alert) =>
            alert.id === newAlert.id
              ? { ...alert, ...newAlert }
              : alert
          );
        }

        setUnreadIds((previousIds) => {
          if (previousIds.includes(newAlert.id)) {
            return previousIds;
          }

          return [newAlert.id, ...previousIds];
        });

        return [newAlert, ...previousAlerts].slice(0, 100);
      });
    };

    socket.on("new_security_alert", handleNewAlert);

    const loadNotifications = async () => {
      try {
        const response = await api.get("/alerts", {
          params: {
            page: 1,
            limit: 100,
            sort: "desc"
          }
        });

        if (cancelled) return;

        const initialAlerts = response.data.alerts || [];

        setAlerts(initialAlerts);

        // Existing alerts are the baseline, not new notifications.
        const knownIds = new Set(
          initialAlerts.map((alert) => alert.id)
        );

        initialLoadComplete.current = true;

        // Process alerts received while the initial request
        // was running.
        const bufferedAlerts = pendingAlerts.current;

        pendingAlerts.current = [];

        bufferedAlerts.forEach((newAlert) => {
          if (!newAlert?.id) return;

          if (knownIds.has(newAlert.id)) {
            setAlerts((previousAlerts) =>
              previousAlerts.map((alert) =>
                alert.id === newAlert.id
                  ? { ...alert, ...newAlert }
                  : alert
              )
            );
          } else {
            knownIds.add(newAlert.id);

            setAlerts((previousAlerts) =>
              [newAlert, ...previousAlerts].slice(0, 100)
            );

            setUnreadIds((previousIds) =>
              previousIds.includes(newAlert.id)
                ? previousIds
                : [newAlert.id, ...previousIds]
            );
          }
        });

      } catch (error) {
        if (cancelled) return;

        console.error("Notification loading error:", error);

        setNotificationError(
          "Unable to load notifications."
        );

        // Continue processing real-time alerts even if
        // the initial API request fails.
        initialLoadComplete.current = true;

        const bufferedAlerts = pendingAlerts.current;

        pendingAlerts.current = [];

        bufferedAlerts.forEach(handleNewAlert);

      } finally {
        if (!cancelled) {
          setNotificationLoading(false);
        }
      }
    };

    loadNotifications();

    return () => {
      cancelled = true;

      socket.off("new_security_alert", handleNewAlert);

      initialLoadComplete.current = false;
      pendingAlerts.current = [];
    };
  }, []);

  // ======================================================
  // SEARCH DATA LOADING
  // ======================================================

  useEffect(() => {
    if (!searchOpen) return;

    let cancelled = false;

    const loadSearchData = async () => {
      try {
        setSearchLoading(true);
        setSearchError("");

        const [eventsResponse, alertsResponse] =
          await Promise.all([
            api.get("/events"),
            api.get("/alerts", {
              params: {
                page: 1,
                limit: 100,
                sort: "desc"
              }
            })
          ]);

        if (cancelled) return;

        setSearchEvents(
          eventsResponse.data.events || []
        );

        setSearchAlerts(
          alertsResponse.data.alerts || []
        );

      } catch (error) {
        if (cancelled) return;

        console.error("Search loading error:", error);

        setSearchError(
          "Unable to load search data."
        );

      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    };

    loadSearchData();

    return () => {
      cancelled = true;
    };
  }, [searchOpen]);

  // ======================================================
  // SEARCH RESULTS
  // ======================================================

  const filteredSearchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (query.length < 2) {
      return {
        events: [],
        alerts: []
      };
    }

    const matches = (values) =>
      values.some((value) =>
        String(value || "")
          .toLowerCase()
          .includes(query)
      );

    const matchingEvents = searchEvents
      .filter((event) =>
        matches([
          event.id,
          event.source_ip,
          event.event_type,
          event.event_source,
          event.username,
          event.hostname,
          event.raw_log
        ])
      )
      .slice(0, 5);

    const matchingAlerts = searchAlerts
      .filter((alert) =>
        matches([
          alert.id,
          alert.alert_type,
          alert.description,
          alert.source_ip,
          alert.severity,
          alert.status
        ])
      )
      .slice(0, 5);

    return {
      events: matchingEvents,
      alerts: matchingAlerts
    };
  }, [searchQuery, searchEvents, searchAlerts]);

  // ======================================================
  // CLOSE PANELS
  // ======================================================

  const closePanels = () => {
    setSearchOpen(false);
    setNotificationOpen(false);
    setSearchQuery("");
  };

  const toggleSearch = () => {
    setNotificationOpen(false);
    setSearchOpen((previous) => !previous);
    setSearchQuery("");
  };

  const toggleNotifications = () => {
    setSearchOpen(false);
    setNotificationOpen((previous) => !previous);
  };

  // ======================================================
  // MARK NOTIFICATIONS AS READ
  // ======================================================

  const markAllAsRead = () => {
    setUnreadIds([]);
  };

  const markAsRead = (alertId) => {
    setUnreadIds((previousIds) =>
      previousIds.filter((id) => id !== alertId)
    );
  };

  const unreadCount = unreadIds.length;

  // ======================================================
  // KEYBOARD HANDLING
  // ======================================================

  useEffect(() => {
    if (!searchOpen && !notificationOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        closePanels();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [searchOpen, notificationOpen]);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  // ======================================================
  // RENDER
  // ======================================================

  return (
    <header className="sticky top-0 z-30 flex h-20 min-w-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-950 px-4 sm:px-6 lg:px-8">

      {/* LEFT SECTION */}

      <div className="flex min-w-0 items-center gap-3">

        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation menu"
          aria-controls="sentinelx-sidebar"
          className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white md:hidden"
        >
          <Menu size={22} />
        </button>

        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold text-white sm:text-lg">
            {currentPage.title}
          </h2>

          <p className="hidden truncate text-xs text-slate-500 sm:block">
            {currentPage.description}
          </p>
        </div>

      </div>

      {/* RIGHT SECTION */}

      <div className="flex shrink-0 items-center gap-2 sm:gap-4 lg:gap-5">

        {/* SEARCH BUTTON */}

        <button
          type="button"
          onClick={toggleSearch}
          aria-label="Search security events and alerts"
          aria-expanded={searchOpen}
          className={`rounded-lg p-2 transition ${
            searchOpen
              ? "bg-slate-800 text-cyan-400"
              : "text-slate-400 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Search size={20} />
        </button>

        {/* NOTIFICATION BUTTON */}

        <button
          type="button"
          onClick={toggleNotifications}
          aria-label={`Notifications, ${unreadCount} unread`}
          aria-expanded={notificationOpen}
          className={`relative rounded-lg p-2 transition ${
            notificationOpen
              ? "bg-slate-800 text-cyan-400"
              : "text-slate-400 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Bell size={20} />

          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {/* USER INFORMATION */}

        <div className="flex items-center gap-2 border-l border-slate-800 pl-3 sm:gap-3 sm:pl-5">

          <CircleUserRound
            size={25}
            className="shrink-0 text-cyan-400 sm:size-7"
          />

          <div className="hidden sm:block">
            <p className="max-w-32 truncate text-sm font-medium text-white">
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
            className="rounded-lg p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
          >
            <LogOut size={19} />
          </button>

        </div>
      </div>

      {/* ================================================== */}
      {/* SEARCH PANEL */}
      {/* ================================================== */}

      {searchOpen && (
        <div className="absolute right-4 top-full z-50 mt-2 w-[calc(100vw-2rem)] max-w-lg overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl sm:right-6 lg:right-8">

          <div className="flex items-center gap-3 border-b border-slate-800 p-4">

            <Search
              size={18}
              className="shrink-0 text-slate-500"
            />

            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search events, alerts, IP addresses..."
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />

            <button
              type="button"
              onClick={closePanels}
              aria-label="Close search"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-white"
            >
              <X size={18} />
            </button>

          </div>

          <div className="max-h-[65vh] overflow-y-auto p-3">

            {searchLoading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-400">
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                />
                Loading search data...
              </div>
            ) : searchError ? (
              <p className="p-6 text-center text-sm text-red-400">
                {searchError}
              </p>
            ) : searchQuery.trim().length < 2 ? (
              <p className="p-6 text-center text-sm text-slate-500">
                Enter at least 2 characters to search.
              </p>
            ) : (
              <>
                {/* ALERT RESULTS */}

                {filteredSearchResults.alerts.length > 0 && (
                  <div className="mb-4">

                    <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Security Alerts
                    </p>

                    {filteredSearchResults.alerts.map((alert) => (
                      <Link
                        key={alert.id}
                        to={`/alerts/${alert.id}`}
                        onClick={closePanels}
                        className="mb-1 block rounded-lg p-3 transition hover:bg-slate-900"
                      >
                        <div className="flex items-center justify-between gap-2">

                          <p className="truncate text-sm font-medium text-white">
                            {alert.alert_type}
                          </p>

                          <span className={`shrink-0 rounded px-2 py-1 text-[10px] font-semibold ${
                            severityStyles[alert.severity] ||
                            "bg-slate-800 text-slate-300"
                          }`}>
                            {alert.severity}
                          </span>

                        </div>

                        <p className="mt-1 truncate text-xs text-slate-400">
                          {alert.description}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {alert.source_ip || "Unknown IP"}
                        </p>

                      </Link>
                    ))}

                  </div>
                )}

                {/* EVENT RESULTS */}

                {filteredSearchResults.events.length > 0 && (
                  <div className="mb-2">

                    <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Security Events
                    </p>

                    {filteredSearchResults.events.map((event) => (
                      <Link
                        key={event.id}
                        to="/events"
                        onClick={closePanels}
                        className="mb-1 block rounded-lg p-3 transition hover:bg-slate-900"
                      >

                        <p className="text-sm font-medium text-white">
                          {event.event_type}
                        </p>

                        <p className="mt-1 truncate text-xs text-slate-400">
                          {event.source_ip || "Unknown IP"}
                          {" · "}
                          {event.event_source}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(event.created_at)}
                        </p>

                      </Link>
                    ))}

                  </div>
                )}

                {/* EMPTY RESULTS */}

                {filteredSearchResults.events.length === 0 &&
                  filteredSearchResults.alerts.length === 0 && (
                    <p className="p-6 text-center text-sm text-slate-500">
                      No matching events or alerts found.
                    </p>
                  )}

              </>
            )}

          </div>

          <div className="border-t border-slate-800 px-4 py-3">
            <p className="text-xs text-slate-500">
              Searching the latest 100 events and 100 alerts.
            </p>
          </div>

        </div>
      )}

      {/* ================================================== */}
      {/* NOTIFICATION PANEL */}
      {/* ================================================== */}

      {notificationOpen && (
        <div className="absolute right-4 top-full z-50 mt-2 w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-xl border border-slate-700 bg-slate-950 shadow-2xl sm:right-6 lg:right-8">

          {/* HEADER */}

          <div className="flex items-center justify-between border-b border-slate-800 p-4">

            <div>
              <h3 className="text-sm font-semibold text-white">
                Notifications
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                {unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}
              </p>
            </div>

            <div className="flex items-center gap-2">

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300"
                >
                  Mark all read
                </button>
              )}

              <button
                type="button"
                onClick={closePanels}
                aria-label="Close notifications"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-800 hover:text-white"
              >
                <X size={18} />
              </button>

            </div>

          </div>

          {/* NOTIFICATION CONTENT */}

          <div className="max-h-[65vh] overflow-y-auto">

            {notificationLoading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-400">
                <LoaderCircle
                  size={17}
                  className="animate-spin"
                />
                Loading notifications...
              </div>
            ) : notificationError && alerts.length === 0 ? (
              <p className="p-6 text-center text-sm text-red-400">
                {notificationError}
              </p>
            ) : alerts.length === 0 ? (
              <div className="p-8 text-center">

                <Bell
                  size={28}
                  className="mx-auto mb-3 text-slate-600"
                />

                <p className="text-sm text-slate-400">
                  No notifications yet.
                </p>

              </div>
            ) : (
              alerts.slice(0, 20).map((alert) => {
                const isUnread = unreadIds.includes(alert.id);

                return (
                  <Link
                    key={alert.id}
                    to={`/alerts/${alert.id}`}
                    onClick={() => {
                      markAsRead(alert.id);
                      closePanels();
                    }}
                    className={`flex gap-3 border-b border-slate-800 p-4 transition hover:bg-slate-900 ${
                      isUnread ? "bg-cyan-500/[0.04]" : ""
                    }`}
                  >

                    <div className="mt-1 shrink-0">
                      <ShieldAlert
                        size={20}
                        className={
                          alert.severity === "CRITICAL" ||
                          alert.severity === "HIGH"
                            ? "text-red-400"
                            : "text-amber-400"
                        }
                      />
                    </div>

                    <div className="min-w-0 flex-1">

                      <div className="flex items-center justify-between gap-2">

                        <p className="truncate text-sm font-medium text-white">
                          {alert.alert_type || "Security Alert"}
                        </p>

                        {isUnread && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full bg-cyan-400"
                            aria-label="Unread"
                          />
                        )}

                      </div>

                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                        {alert.description || "A security alert was detected."}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">

                        <span className={`rounded px-2 py-1 text-[10px] font-semibold ${
                          severityStyles[alert.severity] ||
                          "bg-slate-800 text-slate-300"
                        }`}>
                          {alert.severity || "UNKNOWN"}
                        </span>

                        <span className="text-[10px] text-slate-500">
                          {alert.status || "UNKNOWN"}
                        </span>

                      </div>

                      <div className="mt-2 flex items-center gap-1 text-[10px] text-slate-500">

                        <Clock size={12} />

                        {formatDate(alert.created_at)}

                      </div>

                    </div>

                  </Link>
                );
              })
            )}

          </div>

          {/* FOOTER */}

          <div className="border-t border-slate-800 p-3">

            <Link
              to="/alerts"
              onClick={closePanels}
              className="block rounded-lg py-2 text-center text-xs font-semibold text-cyan-400 transition hover:bg-slate-900 hover:text-cyan-300"
            >
              View All Alerts
            </Link>

          </div>

        </div>
      )}

    </header>
  );
}

export default Topbar;
