import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, Stethoscope, Users } from 'lucide-react'
import client from '../../api/client'

/**
 * Dedicated administrative portal dashboard with live clinic totals from existing endpoints.
 *
 * @return {JSX.Element} Admin dashboard view.
 */
export default function AdminDashboard() {
  const [summary, setSummary] = useState(null)

  useEffect(() => {
    async function loadSummary() {
      try {
        const [doctorsRes, specialtiesRes, vacationsRes] = await Promise.all([
          client.get('/admin/doctors'),
          client.get('/admin/specialties'),
          client.get('/admin/vacations')
        ])
        const doctors = doctorsRes.data || []
        const specialties = specialtiesRes.data || []
        const vacations = vacationsRes.data || []

        setSummary({
          activeDoctors: doctors.filter((d) => d.is_active).length,
          totalDoctors: doctors.length,
          specialtiesCount: specialties.length,
          pendingVacations: vacations.filter((v) => v.status === 'pending').length,
          totalVacations: vacations.length
        })
      } catch {
        setSummary(null)
      }
    }

    loadSummary()
  }, [])

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="page-title">Administration</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage doctors, medical specialties, weekly shifts, and vacation requests
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="stat-card">
            <div className="text-xs text-ink-muted">Active doctors</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {summary ? summary.activeDoctors : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">
              {summary ? `${summary.totalDoctors} registered total` : 'Clinic doctor directory'}
            </div>
          </div>

          <div className="stat-card">
            <div className="text-xs text-ink-muted">Medical specialties</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {summary ? summary.specialtiesCount : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">Configured for appointments and triage</div>
          </div>

          <div className="stat-card">
            <div className="text-xs text-ink-muted">Pending vacation requests</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
              {summary ? summary.pendingVacations : '—'}
            </div>
            <div className="mt-1 text-xs text-ink-muted">
              {summary ? `${summary.totalVacations} requests submitted` : 'Awaiting administrative review'}
            </div>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card flex flex-col justify-between p-6">
            <div>
              <Users className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Doctor directory</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Enroll doctors, maintain license numbers, edit credentials, and schedule weekly shifts
              </p>
            </div>
            <Link to="/admin/doctors" className="btn-primary mt-6 h-9 w-fit text-xs">
              <span>Manage doctors</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <Clock className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Vacation requests</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Review submitted vacation intervals and approve or reject doctor vacation requests
              </p>
            </div>
            <Link to="/admin/vacations" className="btn-secondary mt-6 h-9 w-fit text-xs">
              <span>Review requests</span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="card flex flex-col justify-between p-6">
            <div>
              <Stethoscope className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-ink">Medical specialties</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                Create and manage medical specialties available across the clinic
              </p>
            </div>
            <Link to="/admin/specialties" className="btn-secondary mt-6 h-9 w-fit text-xs">
              <span>Manage specialties</span>
              <ArrowRight className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
