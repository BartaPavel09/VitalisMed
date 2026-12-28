import { useState, useEffect } from 'react'
import { AlertCircle, ArrowRight, Plus, Send, Star, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDate, formatDateTime, formatTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const VACATION_DOT = {
  pending: 'bg-[#b45309]',
  approved: 'bg-[#047857]',
  rejected: 'bg-[#b91c1c]'
}

const APPOINTMENT_DOT = {
  scheduled: 'bg-[#1d4ed8]',
  completed: 'bg-[#047857]',
  cancelled: 'bg-[#9ca3af]'
}

/**
 * Doctor personal dashboard displaying aggregate rating, weekly shifts, vacation requests, and recent appointments.
 *
 * @return {JSX.Element} Doctor dashboard view.
 */
export default function DoctorDashboard() {
  const [profile, setProfile] = useState(null)
  const [shifts, setShifts] = useState([])
  const [vacations, setVacations] = useState([])
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showVacationModal, setShowVacationModal] = useState(false)
  const [vacationForm, setVacationForm] = useState({
    startDate: '',
    endDate: '',
    reason: ''
  })

  useEffect(() => {
    let active = true
    async function loadInitialDashboard() {
      try {
        const [profileRes, shiftsRes, vacationsRes, apptsRes] = await Promise.all([
          client.get('/doctor/profile'),
          client.get('/doctor/shifts'),
          client.get('/doctor/vacations'),
          client.get('/doctor/appointments')
        ])
        if (!active) return
        setProfile(profileRes.data)
        setShifts(shiftsRes.data)
        setVacations(vacationsRes.data)
        setAppointments(apptsRes.data.slice(0, 5))
      } catch {
        if (!active) return
        setError('Failed to load doctor practice data.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialDashboard()
    return () => {
      active = false
    }
  }, [])

  const fetchDashboardData = async () => {
    setError('')
    try {
      const [profileRes, shiftsRes, vacationsRes, apptsRes] = await Promise.all([
        client.get('/doctor/profile'),
        client.get('/doctor/shifts'),
        client.get('/doctor/vacations'),
        client.get('/doctor/appointments')
      ])
      setProfile(profileRes.data)
      setShifts(shiftsRes.data)
      setVacations(vacationsRes.data)
      setAppointments(apptsRes.data.slice(0, 5))
    } catch {
      setError('Failed to load doctor practice data.')
    } finally {
      setLoading(false)
    }
  }

  const handleVacationSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await client.post('/doctor/vacations', {
        start_date: vacationForm.startDate,
        end_date: vacationForm.endDate,
        reason: vacationForm.reason || null
      })
      setShowVacationModal(false)
      setVacationForm({ startDate: '', endDate: '', reason: '' })
      fetchDashboardData()
    } catch (err) {
      setError(extractApiError(err, 'Failed to submit vacation request.'))
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-[#f7f5f0]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
      </div>
    )
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
                  {profile?.full_name}
                </h1>
                <span className="rounded-md bg-[#efece5] px-2.5 py-0.5 text-xs font-medium text-[#525450]">
                  {profile?.specialty_name || 'Doctor'}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-[#525450]">
                Medical license{' '}
                <span className="font-mono text-xs tabular-nums text-[#191b1a]">
                  {profile?.license_number}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-4 rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] px-4 py-3">
              <Star className="h-5 w-5 fill-[#b45309] text-[#b45309]" strokeWidth={1.5} />
              <div>
                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-2xl font-medium text-[#191b1a]">
                    {profile?.average_rating > 0 ? profile.average_rating.toFixed(1) : '—'}
                  </span>
                  <span className="text-xs text-[#6e706a]">/ 5.0</span>
                </div>
                <p className="text-xs text-[#6e706a]">
                  {profile?.total_ratings} patient {profile?.total_ratings === 1 ? 'review' : 'reviews'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <div className="mb-6 rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e0d8] pb-4">
            <h2 className="text-base font-medium text-[#191b1a]">Recent appointments</h2>
            <Link
              to="/doctor/appointments"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-3.5 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
            >
              <span>Manage appointments</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="mt-2 divide-y divide-[#e4e0d8]">
            {appointments.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#525450]">
                No scheduled appointments yet. Patient appointments will appear here.
              </p>
            ) : (
              appointments.map((a) => (
                <Link
                  key={a.id}
                  to="/doctor/appointments"
                  className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-[#f7f5f0]"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#191b1a]">{a.patient_name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#525450]">
                      <span className="font-mono tabular-nums text-[#6e706a]">
                        {formatDateTime(a.appointment_date)}
                      </span>
                      {a.symptoms && <span className="truncate">· {a.symptoms}</span>}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium capitalize text-[#191b1a]">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        APPOINTMENT_DOT[a.status] || 'bg-[#9ca3af]'
                      }`}
                    />
                    <span>{a.status}</span>
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-4">
              <h2 className="text-base font-medium text-[#191b1a]">Weekly shifts</h2>
              <span className="text-xs text-[#6e706a]">Recurring schedule</span>
            </div>

            <div className="mt-2 divide-y divide-[#e4e0d8]">
              {shifts.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#525450]">
                  No shifts scheduled. Contact administration to assign weekly medical shift hours.
                </p>
              ) : (
                shifts.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-3">
                    <span className="text-sm font-medium capitalize text-[#191b1a]">
                      {s.day_of_week}
                    </span>
                    <span className="rounded-md bg-[#f7f5f0] px-2.5 py-1 font-mono text-xs tabular-nums text-[#525450]">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-4">
              <h2 className="text-base font-medium text-[#191b1a]">Vacation requests</h2>
              <button
                type="button"
                onClick={() => setShowVacationModal(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-3 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
              >
                <Plus className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
                <span>Request vacation</span>
              </button>
            </div>

            <div className="mt-2 max-h-80 divide-y divide-[#e4e0d8] overflow-y-auto">
              {vacations.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#525450]">
                  No vacation requests submitted yet.
                </p>
              ) : (
                vacations.map((v) => (
                  <div key={v.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <div className="font-mono text-xs font-medium tabular-nums text-[#191b1a]">
                        {formatDate(v.start_date)} – {formatDate(v.end_date)}
                      </div>
                      {v.reason && (
                        <p className="mt-1 text-xs text-[#525450]">{v.reason}</p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium capitalize text-[#191b1a]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          VACATION_DOT[v.status] || 'bg-[#9ca3af]'
                        }`}
                      />
                      <span>{v.status}</span>
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {showVacationModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-center justify-between border-b border-[#e4e0d8] pb-4">
                <h3 className="text-lg font-medium text-[#191b1a]">Submit vacation request</h3>
                <button
                  type="button"
                  onClick={() => setShowVacationModal(false)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleVacationSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="vac-start" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                      Start date
                    </label>
                    <input
                      id="vac-start"
                      type="date"
                      required
                      value={vacationForm.startDate}
                      onChange={(e) => setVacationForm({ ...vacationForm, startDate: e.target.value })}
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="vac-end" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                      End date
                    </label>
                    <input
                      id="vac-end"
                      type="date"
                      required
                      value={vacationForm.endDate}
                      onChange={(e) => setVacationForm({ ...vacationForm, endDate: e.target.value })}
                      className="h-10 w-full rounded-lg border border-[#e4e0d8] bg-white px-3 text-sm text-[#191b1a] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="vac-reason" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                    Reason (optional)
                  </label>
                  <textarea
                    id="vac-reason"
                    rows="3"
                    value={vacationForm.reason}
                    onChange={(e) => setVacationForm({ ...vacationForm, reason: e.target.value })}
                    placeholder="Annual rest or medical conference attendance"
                    className="w-full rounded-lg border border-[#e4e0d8] bg-white p-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVacationModal(false)}
                    className="h-9 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
                  >
                    <Send className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Submit request</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
