
import { AlertTriangle, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";

const severityStyles = {
  CRITICAL: "bg-red-500/15 text-red-400 border-red-500/20",
  HIGH: "bg-orange-500/15 text-orange-400 border-orange-500/20",
  MEDIUM: "bg-amber-500/15 text-amber-400 border-amber-500/20",
  LOW: "bg-cyan-500/15 text-cyan-400 border-cyan-500/20"
};

const statusStyles = {
  OPEN: "bg-red-500/10 text-red-400",
  INVESTIGATING: "bg-amber-500/10 text-amber-400",
  RESOLVED: "bg-emerald-500/10 text-emerald-400"
};

function RecentAlerts({ alerts = [] }) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 p-5">
        <div>
          <h3 className="font-semibold text-white">
            Recent Security Alerts
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Latest detections from the monitoring engine
          </p>
        </div>

        <div className="rounded-lg bg-amber-500/10 p-2">
          <AlertTriangle className="text-amber-400" size={20} />
        </div>
      </div>

      {/* Alert list */}
      {alerts.length === 0 ? (
        <div className="p-8 text-center">
          <AlertTriangle
            size={28}
            className="mx-auto mb-3 text-slate-600"
          />

          <p className="text-sm font-medium text-slate-300">
            No security alerts
          </p>

          <p className="mt-1 text-xs text-slate-500">
            No alerts are currently available.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-800">

          {alerts.map((alert) => {
            const severity = String(alert.severity || "").toUpperCase();
            const status = String(alert.status || "").toUpperCase();

            return (
              <Link
                key={alert.id}
                to={`/alerts/${alert.id}`}
                className="group flex items-center justify-between gap-4 p-5 transition hover:bg-slate-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400"
              >
                {/* Alert information */}
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium text-white transition group-hover:text-cyan-400">
                    {alert.description || "Security alert"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Source IP: {alert.source_ip || "Unavailable"}
                  </p>
                </div>

                {/* Severity and status */}
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <span
                      className={`inline-flex rounded-md border px-2 py-1 text-xs font-semibold ${
                        severityStyles[severity] ||
                        "border-slate-700 bg-slate-800 text-slate-400"
                      }`}
                    >
                      {severity || "UNKNOWN"}
                    </span>

                    <p className="mt-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${
                          statusStyles[status] ||
                          "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {status || "UNKNOWN"}
                      </span>
                    </p>
                  </div>

                  <ChevronRight
                    size={18}
                    className="text-slate-600 transition group-hover:translate-x-1 group-hover:text-cyan-400"
                  />
                </div>
              </Link>
            );
          })}

        </div>
      )}
    </section>
  );
}

export default RecentAlerts;
