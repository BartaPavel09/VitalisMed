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
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Patient overview
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Check symptoms, schedule a medical appointment, or open your appointment history
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Scheduled</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {loaded ? scheduled.length : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">Active clinic appointments</div>
          </div>

          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Completed</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {loaded ? completedCount : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">Past medical appointments</div>
          </div>

          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Prescriptions</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {loaded ? prescriptionCount : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">Digital records on file</div>
          </div>
        </div>

        {nextAppointment && (
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e4e0d8] bg-white px-6 py-4 shadow-[0_1px_2px_rgba(25,27,26,0.04)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#1d4ed8]" />
              <div>
                <div className="text-xs text-[#6e706a]">Next scheduled appointment</div>
                <div className="mt-0.5 text-sm font-medium text-[#191b1a]">
                  {nextAppointment.doctor_name}{' '}
                  <span className="font-normal text-[#525450]">· {nextAppointment.specialty_name}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs tabular-nums text-[#525450]">
                {formatDateTime(nextAppointment.appointment_date)}
              </span>
              <Link
                to="/patient/appointments"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#1e40af] hover:text-[#1d4ed8]"
              >
                <span>Open details</span>
                <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <CalendarPlus className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">Book appointment</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Select a medical specialty, review doctor shifts, and reserve an open 30-minute slot
              </p>
            </div>
            <Link
              to="/patient/book"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
            >
              <span>Book appointment</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <Stethoscope className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">Symptom triage</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Describe symptoms in English to get a recommended medical specialty and urgency estimate
              </p>
            </div>
            <Link
              to="/patient/triage"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
            >
              <span>Start triage</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <Calendar className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">My appointments</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Review scheduled and past appointments, download .ics reminders, view prescriptions, or rate doctors
              </p>
            </div>
            <Link
              to="/patient/appointments"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
            >
              <span>View appointments</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
