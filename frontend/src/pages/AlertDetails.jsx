
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ShieldAlert,
  Clock,
  Activity,
  Network,
  ChevronLeft,
  ChevronRight,
  Search,
  X
} from 'lucide-react'
import api from '../services/api'

const PAGE_SIZE = 50

const normalizeIp = (ip) => {
  if (!ip) return ''
  return ip.replace(/\/(32|128)$/, '')
}

function AlertDetails() {
  const { id } = useParams()

  const [alert, setAlert] = useState(null)
  const [events, setEvents] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0
  })

  const [loading, setLoading] = useState(true)
  const [eventsLoading, setEventsLoading] = useState(false)
  const [error, setError] = useState('')

  const [page, setPage] = useState(1)
  const [sourceIp, setSourceIp] = useState('')

  // Text filter inputs
  const [usernameInput, setUsernameInput] = useState('')
  const [hostnameInput, setHostnameInput] = useState('')
  const [eventTypeInput, setEventTypeInput] = useState('')

  // Applied text filters
  const [searchFilters, setSearchFilters] = useState({
    username: '',
    hostname: '',
    eventType: ''
  })

  // Time filter inputs
  const [timeRange, setTimeRange] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Applied time filters
  const [appliedTimeFilters, setAppliedTimeFilters] = useState({
    timeRange: 'all',
    startDate: '',
    endDate: ''
  })

  // Fetch alert details
  useEffect(() => {
    const fetchAlert = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get(`/alerts/${id}`)

        setAlert(response.data.alert || response.data)

      } catch (err) {
        console.error('Error fetching alert:', err)
        setError(
          err.response?.data?.message ||
          'Failed to load alert details.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchAlert()
  }, [id])

  // Fetch related security events
  useEffect(() => {
    let cancelled = false

    const fetchRelatedEvents = async () => {
      try {
        setEventsLoading(true)

        const params = {
          page,
          limit: PAGE_SIZE,
          ...searchFilters,
          timeRange: appliedTimeFilters.timeRange
        }

        if (sourceIp) {
          params.sourceIp = sourceIp
        }

        if (appliedTimeFilters.timeRange === 'custom') {
          params.startDate = new Date(
            appliedTimeFilters.startDate
          ).toISOString()

          params.endDate = new Date(
            appliedTimeFilters.endDate
          ).toISOString()
        }

        const response = await api.get(
          `/events/related/${id}`,
          { params }
        )

        if (cancelled) return

        
setEvents(response.data.events || [])

setPagination({
  page: response.data.page ?? 1,
  limit: response.data.limit ?? PAGE_SIZE,
  total: response.data.total ?? 0,
  totalPages: response.data.total_pages ?? 0
})


      } catch (err) {
        if (cancelled) return

        console.error('Error fetching related events:', err)

        setEvents([])
        setPagination({
          page: 1,
          limit: PAGE_SIZE,
          total: 0,
          totalPages: 0
        })

      } finally {
        if (!cancelled) {
          setEventsLoading(false)
        }
      }
    }

    fetchRelatedEvents()

    return () => {
      cancelled = true
    }
  }, [
    id,
    page,
    sourceIp,
    searchFilters,
    appliedTimeFilters
  ])

  // Apply all filters
  const handleSearch = (e) => {
    e.preventDefault()

    if (timeRange === 'custom') {
      if (!startDate || !endDate) {
        alert('Please select both start and end dates.')
        return
      }

      if (new Date(startDate) >= new Date(endDate)) {
        alert('Start date must be earlier than end date.')
        return
      }
    }

    setPage(1)

    setSearchFilters({
      username: usernameInput.trim(),
      hostname: hostnameInput.trim(),
      eventType: eventTypeInput.trim()
    })

    setAppliedTimeFilters({
      timeRange,
      startDate: timeRange === 'custom' ? startDate : '',
      endDate: timeRange === 'custom' ? endDate : ''
    })
  }

  // Clear filters
  const handleClearSearch = () => {
    setUsernameInput('')
    setHostnameInput('')
    setEventTypeInput('')

    setSearchFilters({
      username: '',
      hostname: '',
      eventType: ''
    })

    setTimeRange('all')
    setStartDate('')
    setEndDate('')

    setAppliedTimeFilters({
      timeRange: 'all',
      startDate: '',
      endDate: ''
    })

    setPage(1)
  }

  const hasActiveSearch =
    Object.values(searchFilters).some(Boolean) ||
    appliedTimeFilters.timeRange !== 'all'

  const formatDate = (date) => {
    if (!date) return 'N/A'

    return new Date(date).toLocaleString()
  }

  const getSeverityClass = (severity) => {
    switch (severity?.toUpperCase()) {
      case 'CRITICAL':
        return 'bg-red-500/10 text-red-400 border-red-500/30'

      case 'HIGH':
        return 'bg-orange-500/10 text-orange-400 border-orange-500/30'

      case 'MEDIUM':
        return 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'

      case 'LOW':
        return 'bg-blue-500/10 text-blue-400 border-blue-500/30'

      default:
        return 'bg-gray-500/10 text-gray-400 border-gray-500/30'
    }
  }

  const getStatusClass = (status) => {
    switch (status?.toUpperCase()) {
      case 'OPEN':
        return 'bg-red-500/10 text-red-400'

      case 'INVESTIGATING':
        return 'bg-yellow-500/10 text-yellow-400'

      case 'RESOLVED':
        return 'bg-green-500/10 text-green-400'

      default:
        return 'bg-gray-500/10 text-gray-400'
    }
  }

  const handlePreviousPage = () => {
    if (page > 1) {
      setPage((current) => current - 1)
    }
  }

  const handleNextPage = () => {
    if (page < pagination.totalPages) {
      setPage((current) => current + 1)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-gray-400">
          Loading alert details...
        </div>
      </div>
    )
  }

  if (error || !alert) {
    return (
      <div className="space-y-4">
        <Link
          to="/alerts"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"
        >
          <ArrowLeft size={16} />
          Back to Alerts
        </Link>

        <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6 text-red-400">
          {error || 'Alert not found.'}
        </div>
      </div>
    )
  }

  const alertSourceIps = Array.isArray(alert.source_ips)
    ? alert.source_ips
    : typeof alert.source_ips === 'string'
      ? (() => {
          try {
            return JSON.parse(alert.source_ips)
          } catch {
            return []
          }
        })()
      : []

  const primarySourceIp = normalizeIp(alert.source_ip)

  return (
    <div className="space-y-6">

      {/* Header */}
      <div>
        <Link
          to="/alerts"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white mb-4"
        >
          <ArrowLeft size={16} />
          Back to Alerts
        </Link>

        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <ShieldAlert
                size={25}
                className="text-red-400"
              />

              <h1 className="text-2xl font-bold text-white">
                Alert Details
              </h1>
            </div>

            <p className="text-sm text-gray-400">
              Investigation and analysis of this security alert.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${getSeverityClass(alert.severity)}`}
            >
              {alert.severity || 'UNKNOWN'}
            </span>

            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusClass(alert.status)}`}
            >
              {alert.status || 'UNKNOWN'}
            </span>
          </div>
        </div>
      </div>

      {/* Alert overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-center gap-2 text-gray-400 mb-3">
            <ShieldAlert size={17} />
            <span className="text-sm">Alert Type</span>
          </div>

          <p className="text-lg font-semibold text-white break-words">
            {alert.alert_type || 'N/A'}
          </p>
        </div>

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-center gap-2 text-gray-400 mb-3">
            <Activity size={17} />
            <span className="text-sm">Event Count</span>
          </div>

          <p className="text-2xl font-bold text-white">
            {alert.event_count ?? 0}
          </p>
        </div>

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-center gap-2 text-gray-400 mb-3">
            <Network size={17} />
            <span className="text-sm">Source IP</span>
          </div>

          <p className="text-lg font-semibold text-white break-all">
            {primarySourceIp || 'Multiple / Unknown'}
          </p>
        </div>

        <div className="rounded-xl border border-gray-800 bg-gray-900 p-5">
          <div className="flex items-center gap-2 text-gray-400 mb-3">
            <Clock size={17} />
            <span className="text-sm">Last Seen</span>
          </div>

          <p className="text-sm font-semibold text-white">
            {formatDate(alert.last_seen)}
          </p>
        </div>

      </div>

      {/* Alert information */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6 space-y-5">

        <h2 className="text-lg font-semibold text-white">
          Alert Information
        </h2>

        <div>
          <p className="text-xs text-gray-500 mb-1">
            Description
          </p>

          <p className="text-sm text-gray-300 leading-relaxed">
            {alert.description || 'No description available.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          <div>
            <p className="text-xs text-gray-500 mb-1">
              First Seen
            </p>

            <p className="text-sm text-gray-300">
              {formatDate(alert.first_seen)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500 mb-1">
              Created At
            </p>

            <p className="text-sm text-gray-300">
              {formatDate(alert.created_at)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500 mb-1">
              Last Seen
            </p>

            <p className="text-sm text-gray-300">
              {formatDate(alert.last_seen)}
            </p>
          </div>

          <div>
            <p className="text-xs text-gray-500 mb-1">
              Resolved At
            </p>

            <p className="text-sm text-gray-300">
              {formatDate(alert.resolved_at)}
            </p>
          </div>

        </div>

      </div>

      {/* Source IP information */}
      {alertSourceIps.length > 0 && (
        <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">

          <div className="flex items-center gap-2 mb-4">
            <Network
              size={18}
              className="text-blue-400"
            />

            <h2 className="text-lg font-semibold text-white">
              Participating Source IPs
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {alertSourceIps.map((ip, index) => {
              const normalizedIp = normalizeIp(ip)

              return (
                <button
                  key={`${ip}-${index}`}
                  onClick={() => {
                    setSourceIp(normalizedIp)
                    setPage(1)
                  }}
                  className={`px-3 py-2 rounded-lg border text-sm transition ${
                    sourceIp === normalizedIp
                      ? 'border-blue-500 bg-blue-500/10 text-blue-400'
                      : 'border-gray-700 bg-gray-800 text-gray-300 hover:border-blue-500'
                  }`}
                  title="Filter related events by this IP"
                >
                  {normalizedIp}
                </button>
              )
            })}
          </div>

          {sourceIp && (
            <button
              onClick={() => {
                setSourceIp('')
                setPage(1)
              }}
              className="mt-4 inline-flex items-center gap-2 text-sm text-blue-400 hover:text-blue-300"
            >
              <X size={14} />
              Clear source IP filter
            </button>
          )}

        </div>
      )}

      {/* Related events */}
      <div className="rounded-xl border border-gray-800 bg-gray-900 p-6">

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6">

          <div>
            <h2 className="text-lg font-semibold text-white">
              Related Security Events
            </h2>

            <p className="text-sm text-gray-400 mt-1">
              Investigate the events associated with this alert.
            </p>
          </div>

          <span className="text-sm text-gray-400">
            {pagination.total} matching events
          </span>

        </div>

        {/* Search filters */}
        <form
          onSubmit={handleSearch}
          className="space-y-4 mb-6"
        >

          {/* Time range */}
          <div>
            <label className="block text-sm text-gray-400 mb-2">
              Time Range
            </label>

            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="w-full md:w-72 rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            >
              <option value="all">All Time</option>
              <option value="15m">Last 15 Minutes</option>
              <option value="1h">Last 1 Hour</option>
              <option value="24h">Last 24 Hours</option>
              <option value="7d">Last 7 Days</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          {/* Custom date range */}
          {timeRange === 'custom' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  Start Date and Time
                </label>

                <input
                  type="datetime-local"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">
                  End Date and Time
                </label>

                <input
                  type="datetime-local"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none focus:border-blue-500"
                />
              </div>

            </div>
          )}

          {/* Text filters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Username
              </label>

              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="e.g. root"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Hostname
              </label>

              <input
                type="text"
                value={hostnameInput}
                onChange={(e) => setHostnameInput(e.target.value)}
                placeholder="e.g. sentinelx-test-machine"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Event Type
              </label>

              <input
                type="text"
                value={eventTypeInput}
                onChange={(e) => setEventTypeInput(e.target.value)}
                placeholder="e.g. SSH_LOGIN_FAILED"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-blue-500"
              />
            </div>

          </div>

          {/* Buttons */}
          <div className="flex flex-wrap items-center gap-3">

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-500 transition"
            >
              <Search size={16} />
              Search Events
            </button>

            <button
              type="button"
              onClick={handleClearSearch}
              className="inline-flex items-center gap-2 rounded-lg border border-gray-700 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-800 transition"
            >
              <X size={16} />
              Clear Filters
            </button>

          </div>

        </form>

        {/* Active source IP filter */}
        {sourceIp && (
          <div className="mb-4 flex items-center gap-2 text-sm text-blue-400">
            <Network size={15} />
            Filtering by source IP: {sourceIp}
          </div>
        )}

        {/* Events table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left">

            <thead>
              <tr className="border-b border-gray-800 text-xs uppercase text-gray-500">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Source IP</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Hostname</th>
                <th className="px-4 py-3">Event Type</th>
                <th className="px-4 py-3">Source</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-800">

              {eventsLoading ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-4 py-10 text-center text-gray-400"
                  >
                    Loading related events...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="px-4 py-10 text-center text-gray-400"
                  >
                    No related security events found.
                  </td>
                </tr>
              ) : (
                events.map((event) => (
                  <tr
                    key={event.id}
                    className="hover:bg-gray-800/50 transition"
                  >

                    <td className="px-4 py-3 text-sm text-gray-400 whitespace-nowrap">
                      {formatDate(event.timestamp || event.created_at)}
                    </td>

                    <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">
                      {normalizeIp(event.source_ip) || 'N/A'}
                    </td>

                    <td className="px-4 py-3 text-sm text-gray-300">
                      {event.username || 'N/A'}
                    </td>

                    <td className="px-4 py-3 text-sm text-gray-300">
                      {event.hostname || 'N/A'}
                    </td>

                    <td className="px-4 py-3 text-sm text-gray-300 whitespace-nowrap">
                      {event.event_type || 'N/A'}
                    </td>

                    <td className="px-4 py-3 text-sm text-gray-400 whitespace-nowrap">
                      {event.event_source || 'N/A'}
                    </td>

                  </tr>
                ))
              )}

            </tbody>

          </table>

        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mt-5">

          <p className="text-sm text-gray-400">
            Showing{' '}
            {pagination.total === 0
              ? 0
              : (page - 1) * PAGE_SIZE + 1}
            {' '}to{' '}
            {Math.min(page * PAGE_SIZE, pagination.total)}
            {' '}of {pagination.total} events
          </p>

          <div className="flex items-center gap-3">

            <button
              onClick={handlePreviousPage}
              disabled={page <= 1 || eventsLoading}
              className="inline-flex items-center gap-1 rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <span className="text-sm text-gray-400">
              Page {pagination.totalPages === 0 ? 0 : page}
              {' '}of {pagination.totalPages}
            </span>

            <button
              onClick={handleNextPage}
              disabled={
                page >= pagination.totalPages ||
                eventsLoading ||
                pagination.totalPages === 0
              }
              className="inline-flex items-center gap-1 rounded-lg border border-gray-700 px-3 py-2 text-sm text-gray-300 hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight size={16} />
            </button>

          </div>

        </div>

      </div>

    </div>
  )
}

export default AlertDetails
