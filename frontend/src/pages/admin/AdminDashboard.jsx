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
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
            Administration
          </h1>
          <p className="mt-1 text-sm text-[#525450]">
            Manage doctors, medical specialties, weekly shifts, and vacation requests
          </p>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Active doctors</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {summary ? summary.activeDoctors : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">
              {summary ? `${summary.totalDoctors} registered total` : 'Clinic doctor directory'}
            </div>
          </div>

          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Medical specialties</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {summary ? summary.specialtiesCount : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">Configured for appointments and triage</div>
          </div>

          <div className="rounded-xl border border-[#e4e0d8] bg-white p-5">
            <div className="text-xs text-[#6e706a]">Pending vacation requests</div>
            <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-[#191b1a]">
              {summary ? summary.pendingVacations : '—'}
            </div>
            <div className="mt-1 text-xs text-[#6e706a]">
              {summary ? `${summary.totalVacations} requests submitted` : 'Awaiting administrative review'}
            </div>
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <Users className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">Doctor directory</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Enroll doctors, maintain license numbers, edit credentials, and schedule weekly shifts
              </p>
            </div>
            <Link
              to="/admin/doctors"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98]"
            >
              <span>Manage doctors</span>
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <Clock className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">Vacation requests</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Review submitted vacation intervals and approve or reject doctor vacation requests
              </p>
            </div>
            <Link
              to="/admin/vacations"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
            >
              <span>Review requests</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div>
              <Stethoscope className="h-4 w-4 text-[#525450]" strokeWidth={1.5} />
              <h2 className="mt-3 text-base font-medium text-[#191b1a]">Medical specialties</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#525450]">
                Create and manage medical specialties available across the clinic
              </p>
            </div>
            <Link
              to="/admin/specialties"
              className="mt-6 inline-flex h-9 w-fit items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
            >
              <span>Manage specialties</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
