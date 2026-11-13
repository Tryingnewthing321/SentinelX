import { AlertTriangle } from 'lucide-react'

function RecentAlerts({ alerts = [] }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 p-5">
        <div>
          <h3 className="font-semibold text-white">Recent Security Alerts</h3>
          <p className="mt-1 text-xs text-slate-500">
            Latest detections from the monitoring engine
          </p>
        </div>

        <AlertTriangle className="text-amber-400" size={20} />
      </div>

      {alerts.length === 0 ? (
        <p className="p-6 text-sm text-slate-500">No alerts available.</p>
      ) : (
        <div className="divide-y divide-slate-800">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex items-center justify-between gap-4 p-5">
              <div>
                <p className="text-sm font-medium text-white">
                  {alert.description}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Source IP: {alert.source_ip}
                </p>
              </div>

              <div className="text-right">
                <span className="rounded-md bg-red-500/10 px-2 py-1 text-xs font-semibold text-red-400">
                  {alert.severity}
                </span>
                <p className="mt-2 text-xs text-slate-500">{alert.status}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

export default RecentAlerts