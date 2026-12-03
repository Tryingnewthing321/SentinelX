
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  RefreshCw,
  Search,
  ShieldCheck,
} from 'lucide-react'

import api from '../services/api'
import socket from '../services/socket'

function Alerts() {
  const [alerts, setAlerts] = useState([])
  const [search, setSearch] = useState('')
  const [severity, setSeverity] = useState('ALL')
  const [status, setStatus] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatingId, setUpdatingId] = useState(null)

  // Fetch alerts for manual refresh and status updates
  const fetchAlerts = async () => {
    try {
      const response = await api.get('/alerts', {
        params: { limit: 100 },
      })

      setError('')
      setAlerts(response.data.alerts || [])
    } catch (err) {
      console.error('Alerts API error:', err)
      setError('Unable to retrieve security alerts.')
    } finally {
      setLoading(false)
    }
  }

  // Initial data loading and real-time alert subscription
  useEffect(() => {
    let cancelled = false

    const loadInitialAlerts = async () => {
      try {
        const response = await api.get('/alerts', {
          params: { limit: 100 },
        })

        if (cancelled) return

        setError('')
        setAlerts(response.data.alerts || [])
      } catch (err) {
        if (cancelled) return

        console.error('Alerts API error:', err)
        setError('Unable to retrieve security alerts.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadInitialAlerts()

    const handleNewAlert = (newAlert) => {
      setAlerts((previousAlerts) => {
        const existingAlert = previousAlerts.some(
          (alert) => alert.id === newAlert.id
        )

        if (existingAlert) {
          // Update an existing alert
          return previousAlerts.map((alert) =>
            alert.id === newAlert.id
              ? { ...alert, ...newAlert }
              : alert
          )
        }

        // Add a newly generated alert at the top
        return [newAlert, ...previousAlerts].slice(0, 100)
      })
    }

    socket.on('new_security_alert', handleNewAlert)

    return () => {
      cancelled = true
      socket.off('new_security_alert', handleNewAlert)
    }
  }, [])

  // Update alert status
  const updateStatus = async (alertId, newStatus) => {
    try {
      setUpdatingId(alertId)
      setError('')

      await api.patch(`/alerts/${alertId}/status`, {
        status: newStatus,
      })

      await fetchAlerts()
    } catch (err) {
      console.error('Status update error:', err)
      setError(
        err.response?.data?.message ||
        'Unable to update alert status.'
      )
    } finally {
      setUpdatingId(null)
    }
  }

  // Search and filter alerts
  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      const query = search.toLowerCase()

      const matchesSearch = [
        alert.description,
        alert.source_ip,
        alert.alert_type,
        alert.severity,
        alert.status,
      ].some((value) =>
        String(value || '').toLowerCase().includes(query)
      )

      const matchesSeverity =
        severity === 'ALL' || alert.severity === severity

      const matchesStatus =
        status === 'ALL' || alert.status === status

      return matchesSearch && matchesSeverity && matchesStatus
    })
  }, [alerts, search, severity, status])

  // Alert statistics
  const counts = {
    open: alerts.filter((a) => a.status === 'OPEN').length,
    investigating: alerts.filter(
      (a) => a.status === 'INVESTIGATING'
    ).length,
    resolved: alerts.filter((a) => a.status === 'RESOLVED').length,
    high: alerts.filter(
      (a) => a.severity === 'HIGH' && a.status !== 'RESOLVED'
    ).length,
  }

  const severityStyle = {
    HIGH: 'bg-red-500/10 text-red-400',
    MEDIUM: 'bg-amber-500/10 text-amber-400',
    LOW: 'bg-cyan-500/10 text-cyan-400',
  }

  const statusStyle = {
    OPEN: 'text-red-400',
    INVESTIGATING: 'text-amber-400',
    RESOLVED: 'text-emerald-400',
  }

  const formatDate = (date) => {
    if (!date) return '—'
    return new Date(date).toLocaleString()
  }

  return (
    <div className="space-y-6 p-8">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Alerts Management
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Investigate, track and resolve security threats.
          </p>
        </div>

        <button
          onClick={fetchAlerts}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <Stat
          title="Open Alerts"
          value={counts.open}
          color="text-red-400"
          icon={AlertTriangle}
        />

        <Stat
          title="Investigating"
          value={counts.investigating}
          color="text-amber-400"
          icon={ShieldCheck}
        />

        <Stat
          title="Resolved"
          value={counts.resolved}
          color="text-emerald-400"
          icon={ShieldCheck}
        />

        <Stat
          title="Unresolved High Severity"
          value={counts.high}
          color="text-orange-400"
          icon={AlertTriangle}
        />

      </div>

      {/* Search and Filters */}
      <div className="flex flex-col gap-3 lg:flex-row">

        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search description or source IP..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
          />
        </div>

        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value)}
          className="rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300 outline-none"
        >
          <option value="ALL">All Severities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300 outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="OPEN">Open</option>
          <option value="INVESTIGATING">Investigating</option>
          <option value="RESOLVED">Resolved</option>
        </select>

      </div>

      {/* Alerts Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">

        {loading ? (
          <p className="p-8 text-sm text-slate-400">
            Loading alerts...
          </p>
        ) : filteredAlerts.length === 0 ? (
          <p className="p-8 text-sm text-slate-400">
            No matching alerts found.
          </p>
        ) : (

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left text-sm">

              <thead className="border-b border-slate-800 bg-slate-900/70 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4">Alert</th>
                  <th className="px-5 py-4">Source IP</th>
                  <th className="px-5 py-4">Severity</th>
                  <th className="px-5 py-4">Attempts</th>
                  <th className="px-5 py-4">Created</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Update Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">

                {filteredAlerts.map((alert) => (

                  <tr
                    key={alert.id}
                    className="hover:bg-slate-900/60"
                  >

                    {/* Alert Description and Investigation Link */}
                    <td className="max-w-sm px-5 py-4">

                      <p className="font-medium text-white">
                        {alert.alert_type}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {alert.description}
                      </p>

                      <Link
                        to={`/alerts/${alert.id}`}
                        className="mt-2 inline-block text-xs font-medium text-cyan-400 hover:text-cyan-300"
                      >
                        View Investigation →
                      </Link>

                    </td>

                    {/* Source IP */}
                    <td className="px-5 py-4 font-mono text-cyan-400">
                      {alert.source_ip}
                    </td>

                    {/* Severity */}
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-md px-2 py-1 text-xs font-semibold ${
                          severityStyle[alert.severity] ||
                          'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {alert.severity}
                      </span>
                    </td>

                    {/* Attempts */}
                    <td className="px-5 py-4 text-slate-300">
                      {alert.event_count}
                    </td>

                    {/* Created */}
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                      {formatDate(alert.created_at)}
                    </td>

                    {/* Current Status */}
                    <td className="px-5 py-4">
                      <span
                        className={`text-xs font-semibold ${
                          statusStyle[alert.status] ||
                          'text-slate-400'
                        }`}
                      >
                        {alert.status}
                      </span>
                    </td>

                    {/* Update Status */}
                    <td className="px-5 py-4">
                      <select
                        value={alert.status}
                        disabled={updatingId === alert.id}
                        onChange={(e) =>
                          updateStatus(alert.id, e.target.value)
                        }
                        className="rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 outline-none focus:border-cyan-500 disabled:opacity-50"
                      >
                        <option value="OPEN">Open</option>
                        <option value="INVESTIGATING">
                          Investigating
                        </option>
                        <option value="RESOLVED">Resolved</option>
                      </select>
                    </td>

                  </tr>

                ))}

              </tbody>
            </table>
          </div>
        )}

      </div>

      <p className="text-xs text-slate-500">
        Showing {filteredAlerts.length} of {alerts.length} loaded alerts.
      </p>

    </div>
  )
}

function Stat({ title, value, color, icon: Icon }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={20} className={color} />
      </div>

      <p className="mt-5 text-3xl font-bold text-white">
        {value}
      </p>
    </div>
  )
}

export default Alerts
