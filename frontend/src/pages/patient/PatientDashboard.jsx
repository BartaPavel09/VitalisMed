import { useState, useEffect } from 'react'
import { ArrowRight, Calendar, CalendarPlus, Stethoscope } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDateTime } from '../../utils/dateFormat'

/**
 * Patient overview dashboard providing summary counts and entry points to triage, scheduling, and appointments.
 *
 * @return {JSX.Element} Patient dashboard overview.
 */
export default function PatientDashboard() {
  const [appointments, setAppointments] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    async function loadAppointments() {
      try {
        const res = await client.get('/patient/appointments')
        setAppointments(res.data || [])
      } catch {
        setAppointments([])
      } finally {
        setLoaded(true)
      }
    }

    loadAppointments()
  }, [])

  const scheduled = appointments.filter((a) => a.status === 'scheduled')
  const completedCount = appointments.filter((a) => a.status === 'completed').length
  const prescriptionCount = appointments.filter((a) => a.has_prescription).length

  const now = new Date()
  const nextAppointment = scheduled
    .filter((a) => new Date(a.appointment_date) >= now)
    .sort((a, b) => new Date(a.appointment_date) - new Date(b.appointment_date))[0]

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="page-title">Patient overview</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Check symptoms, schedule a medical appointment, or open your appointment history
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="stat-card">
            <div className="text-xs text-ink-muted">Scheduled</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {loaded ? scheduled.length : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Active clinic appointments</div>
          </div>

          <div className="stat-card">
            <div className="text-xs text-ink-muted">Completed</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {loaded ? completedCount : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Past medical appointments</div>
          </div>

          <div className="stat-card">
            <div className="text-xs text-ink-muted">Prescriptions</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {loaded ? prescriptionCount : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Digital records on file</div>
          </div>
        </div>

        {nextAppointment && (
          <div className="card mb-6 flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <div>
                <div className="text-xs text-ink-muted">Next scheduled appointment</div>
                <div className="mt-0.5 text-sm font-medium text-ink">
                  {nextAppointment.doctor_name}{' '}
                  <span className="font-normal text-ink-secondary">· {nextAppointment.specialty_name}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tabular-nums text-ink-secondary">
                {formatDateTime(nextAppointment.appointment_date)}
              </span>
              <Link
                to="/patient/appointments"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-hover hover:text-primary"
              >
                <span>Open details</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card flex flex-col justify-between p-6">
            <div>
              <CalendarPlus className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Book appointment</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Select a medical specialty, review doctor shifts, and reserve an open 30 minute slot
              </p>
            </div>
            <Link to="/patient/book" className="btn-primary mt-6 h-9 w-fit text-xs">
              <span>Book appointment</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <Stethoscope className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Symptom triage</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Describe symptoms in English to get a recommended medical specialty and urgency estimate
              </p>
            </div>
            <Link to="/patient/triage" className="btn-secondary mt-6 h-9 w-fit text-xs">
              <span>Start triage</span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <Calendar className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">My appointments</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Review scheduled and past appointments, download .ics reminders, view prescriptions, or rate doctors
              </p>
            </div>
            <Link to="/patient/appointments" className="btn-secondary mt-6 h-9 w-fit text-xs">
              <span>View appointments</span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
