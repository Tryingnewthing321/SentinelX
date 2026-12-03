
import { useEffect, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts'

import api from '../services/api'

const COLORS = ['#ef4444', '#f59e0b', '#22d3ee']

function formatDate(date) {
  if (!date) return ''

  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  })
}

function Analytics() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchAnalytics = async () => {
    try {
      const response = await api.get('/analytics')

      setError('')
      setData(response.data)
    } catch (err) {
      console.error('Analytics API error:', err)
      setError('Unable to load security analytics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const loadInitialAnalytics = async () => {
      try {
        const response = await api.get('/analytics')

        if (cancelled) return

        setError('')
        setData(response.data)
      } catch (err) {
        if (cancelled) return

        console.error('Analytics API error:', err)
        setError('Unable to load security analytics.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadInitialAnalytics()

    const interval = setInterval(fetchAnalytics, 30000)

    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  if (loading) {
    return (
      <div className="p-8 text-slate-400">
        Loading security analytics...
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-8">
        <p className="text-red-400">
          {error || 'No analytics data available.'}
        </p>
        <button
          onClick={fetchAnalytics}
          className="mt-4 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300"
        >
          Try again
        </button>
      </div>
    )
  }

  const totals = data.totals

  const eventTrends = data.event_trends.map((item) => ({
    ...item,
    date: formatDate(item.date),
  }))

  const alertTrends = data.alert_trends.map((item) => ({
    ...item,
    date: formatDate(item.date),
  }))

  const severityData = data.severity_distribution.map((item) => ({
    name: item.severity,
    value: item.count,
  }))

  const topSources = data.top_sources.map((item) => ({
    ...item,
    source_ip: item.source_ip.replace(/\/32$/, ''),
  }))

  return (
    <div className="space-y-6 p-8">

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Security Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Analyse security events, threats and detection activity.
          </p>
        </div>

        <button
          onClick={fetchAnalytics}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Events"
          value={totals.total_events}
          icon={Activity}
          color="text-cyan-400"
        />

        <StatCard
          title="Total Alerts"
          value={totals.total_alerts}
          icon={AlertTriangle}
          color="text-red-400"
        />

        <StatCard
          title="Open Alerts"
          value={totals.open_alerts}
          icon={ShieldCheck}
          color="text-orange-400"
        />

        <StatCard
          title="Resolved Alerts"
          value={totals.resolved_alerts}
          icon={ShieldCheck}
          color="text-emerald-400"
        />

      </div>

      {/* Event Trends */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

        <ChartCard
          title="Security Event Trends"
          description="Daily security events over the last 7 days"
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={eventTrends}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <YAxis
                stroke="#64748b"
                allowDecimals={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#fff',
                }}
              />
              <Line
                type="monotone"
                dataKey="event_count"
                name="Events"
                stroke="#22d3ee"
                strokeWidth={3}
                dot={{ fill: '#22d3ee', r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Alert Trends */}
        <ChartCard
          title="Alert Trends"
          description="Daily alerts created over the last 7 days"
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={alertTrends}>
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                stroke="#64748b"
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <YAxis
                stroke="#64748b"
                allowDecimals={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#020617',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#fff',
                }}
              />
              <Bar
                dataKey="alert_count"
                name="Alerts"
                fill="#f97316"
                radius={[5, 5, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

      </div>

      {/* Severity and Top Sources */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">

        <ChartCard
          title="Alert Severity Distribution"
          description="Distribution across all recorded alerts"
        >
          {severityData.length === 0 ? (
            <p className="flex h-[280px] items-center justify-center text-sm text-slate-500">
              No alert severity data available.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={severityData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  outerRadius={90}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {severityData.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        {/* Top Source IPs */}
        <ChartCard
          title="Top Attack Sources"
          description="Source IPs ranked by recorded security events"
        >
          {topSources.length === 0 ? (
            <p className="flex h-[280px] items-center justify-center text-sm text-slate-500">
              No source IP data available.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={topSources}
                layout="vertical"
                margin={{ left: 20, right: 20 }}
              >
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="source_ip"
                  stroke="#64748b"
                  width={120}
                  tick={{ fill: '#22d3ee', fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#020617',
                    border: '1px solid #334155',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
                <Bar
                  dataKey="event_count"
                  name="Events"
                  fill="#22d3ee"
                  radius={[0, 5, 5, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

      </div>

      <p className="text-xs text-slate-500">
        Analytics are aggregated from PostgreSQL. Charts refresh automatically every 30 seconds.
      </p>

    </div>
  )
}

function StatCard({ title, value, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <Icon size={20} className={color} />
      </div>
      <p className="mt-5 text-3xl font-bold text-white">{value}</p>
    </div>
  )
}

function ChartCard({ title, description, children }) {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-950 p-5">
      <div className="mb-5">
        <h2 className="font-semibold text-white">{title}</h2>
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      </div>
      {children}
    </section>
  )
}

export default Analytics
