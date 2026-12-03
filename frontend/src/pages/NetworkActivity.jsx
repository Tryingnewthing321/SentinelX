
import { useEffect, useState } from 'react'
import {
  Globe,
  Activity,
  Monitor,
  RefreshCw,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'

import api from '../services/api'
import socket from '../services/socket'

function NetworkActivity() {
  const [summary, setSummary] = useState({
    total_events: 0,
    unique_source_ips: 0,
  })
  const [topSources, setTopSources] = useState([])
  const [recentEvents, setRecentEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchNetworkData = async () => {
    try {
      const response = await api.get('/network')

      setError('')
      setSummary(response.data.summary)
      setTopSources(response.data.top_sources || [])
      setRecentEvents(response.data.recent_events || [])
    } catch (err) {
      console.error('Network API error:', err)
      setError('Unable to retrieve network activity.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const loadInitialNetworkData = async () => {
      try {
        const response = await api.get('/network')

        if (cancelled) return

        setError('')
        setSummary(response.data.summary)
        setTopSources(response.data.top_sources || [])
        setRecentEvents(response.data.recent_events || [])
      } catch (err) {
        if (cancelled) return

        console.error('Network API error:', err)
        setError('Unable to retrieve network activity.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    const handleNewEvent = (event) => {
      if (!event.source_ip) return

      setRecentEvents((previousEvents) => [
        event,
        ...previousEvents.filter((item) => item.id !== event.id),
      ].slice(0, 50))
    }

    socket.on('new_security_event', handleNewEvent)

    loadInitialNetworkData()

    // Refresh aggregate statistics every 15 seconds.
    const refreshInterval = setInterval(() => {
      fetchNetworkData()
    }, 15000)

    return () => {
      cancelled = true
      socket.off('new_security_event', handleNewEvent)
      clearInterval(refreshInterval)
    }
  }, [])

  const formatDate = (date) => {
    if (!date) return '—'
    return new Date(date).toLocaleString()
  }

  if (loading) {
    return (
      <div className="p-8 text-slate-300">
        Loading network activity...
      </div>
    )
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Network Activity
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Monitor source IPs and network security events.
          </p>
        </div>

        <button
          onClick={fetchNetworkData}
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Network Events"
          value={summary.total_events}
          icon={Activity}
          color="text-cyan-400"
        />

        <StatCard
          title="Unique Source IPs"
          value={summary.unique_source_ips}
          icon={Globe}
          color="text-blue-400"
        />

        <StatCard
          title="Recent Event Sources"
          value={new Set(recentEvents.map((event) => event.event_source)).size}
          icon={Monitor}
          color="text-emerald-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <h2 className="mb-5 text-lg font-semibold text-white">
            Top Source IPs
          </h2>

          {topSources.length === 0 ? (
            <p className="text-sm text-slate-400">
              No source IP data available.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={topSources}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis
                  dataKey="source_ip"
                  stroke="#94a3b8"
                  tick={{ fontSize: 11 }}
                />
                <YAxis stroke="#94a3b8" />
                <Tooltip />
                <Bar
                  dataKey="event_count"
                  fill="#06b6d4"
                  radius={[5, 5, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <h2 className="mb-5 text-lg font-semibold text-white">
            Source IP Statistics
          </h2>

          <div className="space-y-4">
            {topSources.map((source) => (
              <div
                key={source.source_ip}
                className="rounded-lg border border-slate-800 bg-slate-900 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm text-cyan-400">
                    {source.source_ip.replace('/32', '')}
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {source.event_count} events
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  Last seen: {formatDate(source.last_seen)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        <div className="border-b border-slate-800 p-5">
          <h2 className="text-lg font-semibold text-white">
            Recent Network Events
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Latest 50 recorded network events
          </p>
        </div>

        {recentEvents.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">
            No network events found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-900 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-4">Event Type</th>
                  <th className="px-5 py-4">Source IP</th>
                  <th className="px-5 py-4">Username</th>
                  <th className="px-5 py-4">Hostname</th>
                  <th className="px-5 py-4">Timestamp</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">
                {recentEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-900/60">
                    <td className="px-5 py-4 text-red-400">
                      {event.event_type}
                    </td>
                    <td className="px-5 py-4 font-mono text-cyan-400">
                      {event.source_ip?.replace('/32', '')}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {event.username || '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {event.hostname || '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">
                      {formatDate(event.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ title, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={21} className={color} />
      </div>
      <p className="mt-4 text-3xl font-bold text-white">{value}</p>
    </div>
  )
}

export default NetworkActivity
