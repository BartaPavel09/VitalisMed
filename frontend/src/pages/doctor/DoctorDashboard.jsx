import { useState, useEffect, useRef } from 'react'
import { AlertCircle, ArrowRight, Plus, Send, Star, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDate, formatDateTime, formatTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'
import { APPOINTMENT_STATUS_DOT, VACATION_STATUS_DOT } from '../../utils/statusStyles'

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
  const [ratings, setRatings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showVacationModal, setShowVacationModal] = useState(false)
  const reviewsRef = useRef(null)
  const [vacationForm, setVacationForm] = useState({
    startDate: '',
    endDate: '',
    reason: ''
  })

  useEffect(() => {
    let active = true
    async function loadInitialDashboard() {
      try {
        const [profileRes, shiftsRes, vacationsRes, apptsRes, ratingsRes] = await Promise.all([
          client.get('/doctor/profile'),
          client.get('/doctor/shifts'),
          client.get('/doctor/vacations'),
          client.get('/doctor/appointments'),
          client.get('/doctor/ratings')
        ])
        if (!active) return
        setProfile(profileRes.data)
        setShifts(shiftsRes.data)
        setVacations(vacationsRes.data)
        setAppointments(apptsRes.data.slice(0, 5))
        setRatings(ratingsRes.data || [])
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
      const [profileRes, shiftsRes, vacationsRes, apptsRes, ratingsRes] = await Promise.all([
        client.get('/doctor/profile'),
        client.get('/doctor/shifts'),
        client.get('/doctor/vacations'),
        client.get('/doctor/appointments'),
        client.get('/doctor/ratings')
      ])
      setProfile(profileRes.data)
      setShifts(shiftsRes.data)
      setVacations(vacationsRes.data)
      setAppointments(apptsRes.data.slice(0, 5))
      setRatings(ratingsRes.data || [])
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
      <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center bg-page">
        <div className="spinner"></div>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="card mb-6 p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="page-title">{profile?.full_name}</h1>
                <span className="rounded-md bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                  {profile?.specialty_name || 'Doctor'}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-ink-secondary">
                Medical license{' '}
                <span className="font-mono text-xs tabular-nums text-ink">
                  {profile?.license_number}
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="panel-inset flex items-center gap-4 px-4 py-3 text-left transition-colors duration-150 hover:border-line-strong hover:bg-subtle/60"
            >
              <Star className="h-5 w-5 fill-warning text-warning" strokeWidth={1.5} />
              <div>
                <div className="flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-2xl font-medium text-ink">
                    {profile?.average_rating > 0 ? profile.average_rating.toFixed(1) : '-'}
                  </span>
                  <span className="text-xs text-ink-muted">/ 5.0</span>
                </div>
                <p className="text-xs text-ink-muted">
                  {profile?.total_ratings} patient {profile?.total_ratings === 1 ? 'review' : 'reviews'}
                </p>
              </div>
            </button>
          </div>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <div className="card mb-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <h2 className="text-base font-medium text-ink">Recent appointments</h2>
            <Link to="/doctor/appointments" className="btn-primary h-9 px-3.5 text-xs">
              <span>Manage appointments</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="mt-2 divide-y divide-line">
            {appointments.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-secondary">
                No scheduled appointments yet. Patient appointments will appear here.
              </p>
            ) : (
              appointments.map((a) => (
                <Link
                  key={a.id}
                  to="/doctor/appointments"
                  className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 transition-colors duration-150 hover:bg-page"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-ink">{a.patient_name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-secondary">
                      <span className="font-mono tabular-nums text-ink-muted">
                        {formatDateTime(a.appointment_date)}
                      </span>
                      {a.symptoms && <span className="truncate">· {a.symptoms}</span>}
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium capitalize text-ink">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        APPOINTMENT_STATUS_DOT[a.status] || 'bg-neutral-dot'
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
          <div className="card p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 className="text-base font-medium text-ink">Weekly shifts</h2>
              <span className="text-xs text-ink-muted">Recurring schedule</span>
            </div>

            <div className="mt-2 divide-y divide-line">
              {shifts.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-secondary">
                  No shifts scheduled. Contact administration to assign weekly medical shift hours.
                </p>
              ) : (
                shifts.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-3">
                    <span className="text-sm font-medium capitalize text-ink">
                      {s.day_of_week}
                    </span>
                    <span className="rounded-md bg-page px-2.5 py-1 font-mono text-xs tabular-nums text-ink-secondary">
                      {formatTime(s.start_time)} – {formatTime(s.end_time)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h2 className="text-base font-medium text-ink">Vacation requests</h2>
              <button
                type="button"
                onClick={() => setShowVacationModal(true)}
                className="btn-secondary h-8 px-3 text-xs"
              >
                <Plus className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                <span>Request vacation</span>
              </button>
            </div>

            <div className="mt-2 max-h-80 divide-y divide-line overflow-y-auto">
              {vacations.length === 0 ? (
                <p className="py-8 text-center text-sm text-ink-secondary">
                  No vacation requests submitted yet.
                </p>
              ) : (
                vacations.map((v) => (
                  <div key={v.id} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <div className="font-mono text-xs font-medium tabular-nums text-ink">
                        {formatDate(v.start_date)} – {formatDate(v.end_date)}
                      </div>
                      {v.reason && (
                        <p className="mt-1 text-xs text-ink-secondary">{v.reason}</p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium capitalize text-ink">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          VACATION_STATUS_DOT[v.status] || 'bg-neutral-dot'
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

        <div ref={reviewsRef} className="card mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
            <div>
              <h2 className="text-base font-medium text-ink">Patient reviews</h2>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Anonymous feedback from completed appointments (patient identities are hidden)
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-ink-muted">
              {ratings.length} {ratings.length === 1 ? 'review' : 'reviews'}
            </span>
          </div>

          <div className="mt-2 divide-y divide-line">
            {ratings.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-secondary">
                No patient reviews yet. Ratings appear here after patients evaluate completed appointments.
              </p>
            ) : (
              ratings.map((review) => (
                <div key={review.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= review.score
                              ? 'fill-warning text-warning'
                              : 'text-line-strong'
                          }`}
                          strokeWidth={1.5}
                        />
                      ))}
                      <span className="ml-1.5 font-mono text-xs font-medium tabular-nums text-ink">
                        {review.score} / 5
                      </span>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-ink-muted">
                      {formatDate(review.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {review.comment || 'No written comment.'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {showVacationModal && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <h3 className="text-lg font-medium text-ink">Submit vacation request</h3>
                <button
                  type="button"
                  onClick={() => setShowVacationModal(false)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleVacationSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="vac-start" className="mb-1.5 block text-sm font-medium text-ink">
                      Start date
                    </label>
                    <input
                      id="vac-start"
                      type="date"
                      required
                      value={vacationForm.startDate}
                      onChange={(e) => setVacationForm({ ...vacationForm, startDate: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="vac-end" className="mb-1.5 block text-sm font-medium text-ink">
                      End date
                    </label>
                    <input
                      id="vac-end"
                      type="date"
                      required
                      value={vacationForm.endDate}
                      onChange={(e) => setVacationForm({ ...vacationForm, endDate: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="vac-reason" className="mb-1.5 block text-sm font-medium text-ink">
                    Reason (optional)
                  </label>
                  <textarea
                    id="vac-reason"
                    rows="3"
                    value={vacationForm.reason}
                    onChange={(e) => setVacationForm({ ...vacationForm, reason: e.target.value })}
                    placeholder="Annual rest or medical conference attendance"
                    className="textarea-field"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowVacationModal(false)}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary h-9 text-xs">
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
