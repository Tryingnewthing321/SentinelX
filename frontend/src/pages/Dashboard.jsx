
import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ShieldCheck,
  Clock,
  RefreshCw,
} from 'lucide-react'

import api from '../services/api'
import StatCard from '../components/dashboard/StatCard'
import RecentAlerts from '../components/dashboard/RecentAlerts'
import socket from '../services/socket'

function Dashboard() {
  const [alerts, setAlerts] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchDashboardData = async () => {
    try {
      setError('')

      const [alertResponse, eventResponse] = await Promise.all([
        api.get('/alerts'),
        api.get('/events'),
      ])

      setAlerts(alertResponse.data.alerts || [])

      const eventData = eventResponse.data
      setEvents(Array.isArray(eventData) ? eventData : eventData.events || [])
    } catch (err) {
      console.error('Dashboard API error:', err)
      setError('Unable to load dashboard data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
  const handleNewEvent = (newEvent) => {
    setEvents((previousEvents) => {
      const exists = previousEvents.some(
        (event) => event.id === newEvent.id
      )

      if (exists) return previousEvents

      return [newEvent, ...previousEvents].slice(0, 100)
    })
  }

  const handleNewAlert = (newAlert) => {
    setAlerts((previousAlerts) => {
      const exists = previousAlerts.some(
        (alert) => alert.id === newAlert.id
      )

      if (exists) {
        return previousAlerts.map((alert) =>
          alert.id === newAlert.id
            ? { ...alert, ...newAlert }
            : alert
        )
      }

      return [newAlert, ...previousAlerts].slice(0, 100)
    })
  }

  // Register listeners before the initial API request
  socket.on('new_security_event', handleNewEvent)
  socket.on('new_security_alert', handleNewAlert)

  fetchDashboardData()

  return () => {
    socket.off('new_security_event', handleNewEvent)
    socket.off('new_security_alert', handleNewAlert)
  }
}, [])

  const openAlerts = alerts.filter(
    (alert) => alert.status === 'OPEN'
  ).length

  const highAlerts = alerts.filter(
    (alert) => alert.severity === 'HIGH' && alert.status !== 'RESOLVED'
  ).length

  const resolvedAlerts = alerts.filter(
    (alert) => alert.status === 'RESOLVED'
  ).length

  if (loading) {
    return (
      <div className="p-8 text-slate-300">
        Loading security dashboard...
      </div>
    )
  }

  return (
    <div className="space-y-8 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Security Overview
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor your security infrastructure and threats.
          </p>
        </div>

        <button
          onClick={fetchDashboardData}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {error}
        </p>
      )}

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

      <RecentAlerts alerts={alerts} />
    </div>
  )
}

export default Dashboard
