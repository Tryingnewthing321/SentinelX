
import socket from '../services/socket'
import { useEffect, useMemo, useState } from 'react'
import { Search, RefreshCw, Activity } from 'lucide-react'
import api from '../services/api'

function SecurityEvents() {
  const [events, setEvents] = useState([])
  const [search, setSearch] = useState('')
  const [eventType, setEventType] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchEvents = async () => {
    try {
      const response = await api.get('/events')

      setError('')
      setEvents(
        Array.isArray(response.data)
          ? response.data
          : response.data.events || []
      )
    } catch (err) {
      console.error('Events API error:', err)
      setError('Unable to retrieve security events.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false

    const loadInitialEvents = async () => {
      try {
        const response = await api.get('/events')

        if (cancelled) return

        setError('')
        setEvents(
          Array.isArray(response.data)
            ? response.data
            : response.data.events || []
        )
      } catch (err) {
        if (cancelled) return

        console.error('Events API error:', err)
        setError('Unable to retrieve security events.')
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    const handleNewEvent = (newEvent) => {
      setEvents((previousEvents) => {
        // Prevent duplicate events.
        const alreadyExists = previousEvents.some(
          (event) => event.id === newEvent.id
        )

        if (alreadyExists) return previousEvents

        // Add newest event at the top.
        return [newEvent, ...previousEvents].slice(0, 100)
      })
    }

    socket.on('new_security_event', handleNewEvent)

    loadInitialEvents()

    return () => {
      cancelled = true
      socket.off('new_security_event', handleNewEvent)
    }
  }, [])

  const eventTypes = useMemo(
    () => [...new Set(events.map((event) => event.event_type))],
    [events]
  )

  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesType =
        eventType === 'ALL' || event.event_type === eventType

      const query = search.toLowerCase()

      const matchesSearch = [
        event.source_ip,
        event.event_type,
        event.event_source,
        event.username,
        event.hostname,
        event.raw_log,
      ].some((value) => String(value || '').toLowerCase().includes(query))

      return matchesType && matchesSearch
    })
  }, [events, search, eventType])

  const formatDate = (date) => {
    if (!date) return '—'

    return new Date(date).toLocaleString()
  }

  return (
    <div className="space-y-6 p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Security Events</h1>
          <p className="mt-1 text-sm text-slate-400">
            Inspect and investigate recorded security activity.
          </p>
        </div>

        <button
          onClick={fetchEvents}
          className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <div className="flex items-center gap-3">
            <Activity className="text-cyan-400" size={21} />
            <span className="text-sm text-slate-400">Loaded Events</span>
          </div>
          <p className="mt-4 text-3xl font-bold text-white">{events.length}</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-sm text-slate-400">Event Types</p>
          <p className="mt-4 text-3xl font-bold text-white">
            {eventTypes.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5">
          <p className="text-sm text-slate-400">Matching Events</p>
          <p className="mt-4 text-3xl font-bold text-white">
            {filteredEvents.length}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search IP, username, hostname or event..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-3 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
          />
        </div>

        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          className="rounded-lg border border-slate-800 bg-slate-950 px-4 py-3 text-sm text-slate-300 outline-none focus:border-cyan-500"
        >
          <option value="ALL">All Event Types</option>
          {eventTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
        {loading ? (
          <p className="p-8 text-sm text-slate-400">Loading events...</p>
        ) : error ? (
          <p className="p-8 text-sm text-red-400">{error}</p>
        ) : filteredEvents.length === 0 ? (
          <p className="p-8 text-sm text-slate-400">
            No matching events found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="border-b border-slate-800 bg-slate-900/70 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-4">Event Type</th>
                  <th className="px-5 py-4">Source IP</th>
                  <th className="px-5 py-4">Username</th>
                  <th className="px-5 py-4">Hostname</th>
                  <th className="px-5 py-4">Event Source</th>
                  <th className="px-5 py-4">Timestamp</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-800">
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="hover:bg-slate-900/60">
                    <td className="px-5 py-4">
                      <span className="rounded-md bg-red-500/10 px-2 py-1 text-xs font-medium text-red-400">
                        {event.event_type}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-cyan-400">
                      {event.source_ip}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {event.username || '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {event.hostname || '—'}
                    </td>
                    <td className="px-5 py-4 text-slate-400">
                      {event.event_source || '—'}
                    </td>
                    <td className="px-5 py-4 whitespace-nowrap text-slate-400">
                      {formatDate(event.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Showing {filteredEvents.length} of {events.length} loaded events.
      </p>
    </div>
  )
}

export default SecurityEvents
