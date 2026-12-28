import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, CalendarPlus, Check, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDateTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const STATUS_DOT = {
  scheduled: 'bg-[#1d4ed8]',
  completed: 'bg-[#047857]',
  cancelled: 'bg-[#9ca3af]'
}

const URGENCY_DOT = {
  low: 'bg-[#6e706a]',
  medium: 'bg-[#1d4ed8]',
  high: 'bg-[#b45309]',
  emergency: 'bg-[#b91c1c]'
}

/**
 * Doctor appointment management page supporting completion, .ics calendar export, and 24h-advance cancellation.
 *
 * @return {JSX.Element} Doctor appointments management view.
 */
export default function DoctorAppointments() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')

  useEffect(() => {
    let active = true
    async function loadInitialAppointments() {
      try {
        const res = await client.get('/doctor/appointments')
        if (!active) return
        setAppointments(res.data)
      } catch {
        if (!active) return
        setError('Failed to load appointments.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialAppointments()
    return () => {
      active = false
    }
  }, [])

  const fetchAppointments = async () => {
    setError('')
    try {
      const res = await client.get('/doctor/appointments')
      setAppointments(res.data)
    } catch {
      setError('Failed to load appointments.')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = async (id) => {
    setError('')
    setActionSuccess('')
    try {
      await client.patch(`/doctor/appointments/${id}/cancel`)
      setActionSuccess('Appointment cancelled')
      fetchAppointments()
    } catch (err) {
      setError(
        extractApiError(
          err,
          'Failed to cancel appointment. Cancellation deadline is 24 hours in advance.'
        )
      )
    }
  }

  const handleDownloadIcs = async (id) => {
    setError('')
    try {
      const res = await client.get(`/doctor/appointments/${id}/ics`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/calendar' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `vitalismed-appointment-${id}.ics`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      setError('Failed to download calendar reminder.')
    }
  }

  const handleComplete = async (id) => {
    setError('')
    setActionSuccess('')
    try {
      await client.patch(`/doctor/appointments/${id}/complete`)
      setActionSuccess('Appointment marked as completed')
      fetchAppointments()
    } catch (err) {
      setError(extractApiError(err, 'Failed to complete appointment.'))
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/doctor/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#525450] transition-colors duration-150 hover:text-[#191b1a]"
        >
          <ArrowLeft className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Patient appointments
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Review scheduled appointments, triage urgency classifications, and completion actions
          </p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {actionSuccess && (
          <div className="mb-6 rounded-xl border border-[#7ecba9] bg-[#e6f6ef] p-4 text-sm text-[#047857]">
            {actionSuccess}
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#e4e0d8] text-left text-sm">
                <thead className="bg-[#f7f5f0]/70 text-xs font-medium text-[#6e706a]">
                  <tr>
                    <th className="py-3 pl-6 pr-4 font-medium">Patient</th>
                    <th className="px-4 py-3 font-medium">Date & time</th>
                    <th className="px-4 py-3 font-medium">Symptoms & triage</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="whitespace-nowrap py-3 pl-4 pr-6 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {appointments.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-[#525450]">
                        No appointments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    appointments.map((a) => {
                      const isWithin24Hours = new Date(a.appointment_date) - new Date() < 24 * 3600 * 1000

                      return (
                        <tr key={a.id} className="transition-colors duration-150 hover:bg-[#f7f5f0]/50">
                          <td className="py-4 pl-6 pr-4">
                            <div className="font-medium text-[#191b1a]">{a.patient_name}</div>
                            <div className="mt-0.5 text-xs text-[#525450]">{a.patient_email}</div>
                            {a.patient_phone && (
                              <div className="font-mono text-xs tabular-nums text-[#6e706a]">
                                {a.patient_phone}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 font-mono text-xs tabular-nums text-[#191b1a]">
                            {formatDateTime(a.appointment_date)}
                          </td>
                          <td className="max-w-[220px] px-4 py-4">
                            <p className="truncate text-xs text-[#525450]">{a.symptoms || 'None specified'}</p>
                            {a.triage_urgency && (
                              <span className="mt-1 inline-flex items-center gap-1.5 text-xs capitalize text-[#191b1a]">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    URGENCY_DOT[a.triage_urgency] || 'bg-[#6e706a]'
                                  }`}
                                />
                                <span>Urgency: {a.triage_urgency}</span>
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-[#191b1a]">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  STATUS_DOT[a.status] || 'bg-[#9ca3af]'
                                }`}
                              />
                              <span>{a.status}</span>
                            </span>
                          </td>
                          <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {a.status === 'scheduled' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleComplete(a.id)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-3 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
                                  >
                                    <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    <span>Complete</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadIcs(a.id)}
                                    aria-label="Download .ics calendar reminder"
                                    title="Download .ics calendar reminder"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a]"
                                  >
                                    <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCancel(a.id)}
                                    disabled={isWithin24Hours}
                                    title={isWithin24Hours ? 'Cannot cancel within 24h of appointment' : 'Cancel scheduled appointment'}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#fecaca] bg-white px-2.5 text-xs font-medium text-[#b91c1c] transition-colors duration-150 hover:bg-[#fef2f2] disabled:cursor-not-allowed disabled:opacity-45"
                                  >
                                    <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                                    <span>Cancel</span>
                                  </button>
                                </>
                              )}

                              {a.status === 'completed' && (
                                <span className="text-xs text-[#6e706a]">Completed</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
