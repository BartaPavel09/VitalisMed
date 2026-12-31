import { useState, useEffect, useMemo } from 'react'
import { AlertCircle, ArrowLeft, ChevronDown, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDate } from '../../utils/dateFormat'

const CHART_COLORS = {
  completed: '#047857',
  scheduled: '#1d4ed8',
  cancelled: '#b8b3a8',
  track: '#efece5',
  grid: '#e4e0d8',
  rating: '#b45309'
}

/**
 * Horizontal stacked SVG bar chart showing completed, scheduled, and cancelled appointments per specialty.
 *
 * @param {object} props Component props.
 * @param {Array<object>} props.items Specialty appointment breakdown list.
 * @return {JSX.Element} Responsive SVG stacked bar chart.
 */
function AppointmentsBySpecialtyChart({ items }) {
  const maxTotal = Math.max(1, ...items.map((item) => item.total))
  const rowHeight = 42
  const leftWidth = 148
  const rightPadding = 44
  const barAreaWidth = 340
  const svgWidth = leftWidth + barAreaWidth + rightPadding
  const svgHeight = Math.max(80, items.length * rowHeight + 28)

  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-ink-secondary">
        No specialty data available yet.
      </p>
    )
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_COLORS.completed }} />
          <span>Completed</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_COLORS.scheduled }} />
          <span>Scheduled</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CHART_COLORS.cancelled }} />
          <span>Cancelled</span>
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        className="w-full overflow-visible"
        role="img"
        aria-label="Appointments by medical specialty chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
          const x = leftWidth + fraction * barAreaWidth
          const tickVal = Math.round(fraction * maxTotal)
          return (
            <g key={fraction}>
              <line
                x1={x}
                y1={4}
                x2={x}
                y2={items.length * rowHeight + 4}
                stroke={CHART_COLORS.grid}
                strokeWidth="1"
                strokeDasharray={fraction === 0 ? undefined : '3 3'}
              />
              <text
                x={x}
                y={items.length * rowHeight + 20}
                textAnchor="middle"
                className="fill-ink-muted font-mono text-[10px]"
              >
                {tickVal}
              </text>
            </g>
          )
        })}

        {items.map((item, idx) => {
          const y = idx * rowHeight + 12
          const completedW = (item.completed / maxTotal) * barAreaWidth
          const scheduledW = (item.scheduled / maxTotal) * barAreaWidth
          const cancelledW = (item.cancelled / maxTotal) * barAreaWidth
          const totalW = completedW + scheduledW + cancelledW

          return (
            <g key={item.specialty_id}>
              <text
                x={leftWidth - 12}
                y={y + 14}
                textAnchor="end"
                className="fill-ink text-[12px] font-medium"
              >
                {item.specialty_name.length > 19
                  ? `${item.specialty_name.slice(0, 18)}...`
                  : item.specialty_name}
              </text>

              <rect
                x={leftWidth}
                y={y + 2}
                width={barAreaWidth}
                height={18}
                rx={4}
                fill={CHART_COLORS.track}
              />

              {completedW > 0 && (
                <rect
                  x={leftWidth}
                  y={y + 2}
                  width={completedW}
                  height={18}
                  rx={3}
                  fill={CHART_COLORS.completed}
                >
                  <title>{`${item.specialty_name}: ${item.completed} completed`}</title>
                </rect>
              )}

              {scheduledW > 0 && (
                <rect
                  x={leftWidth + completedW}
                  y={y + 2}
                  width={scheduledW}
                  height={18}
                  rx={completedW === 0 ? 3 : 0}
                  fill={CHART_COLORS.scheduled}
                >
                  <title>{`${item.specialty_name}: ${item.scheduled} scheduled`}</title>
                </rect>
              )}

              {cancelledW > 0 && (
                <rect
                  x={leftWidth + completedW + scheduledW}
                  y={y + 2}
                  width={cancelledW}
                  height={18}
                  rx={completedW + scheduledW === 0 ? 3 : 2}
                  fill={CHART_COLORS.cancelled}
                >
                  <title>{`${item.specialty_name}: ${item.cancelled} cancelled`}</title>
                </rect>
              )}

              <text
                x={leftWidth + Math.max(totalW, 0) + 8}
                y={y + 15}
                className="fill-ink-secondary font-mono text-[11px] font-medium"
              >
                {item.total}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/**
 * SVG donut chart visualizing overall appointment status distribution.
 *
 * @param {object} props Component props.
 * @param {object} props.totals Aggregate appointment status totals.
 * @return {JSX.Element} SVG donut chart and percentage legend.
 */
function AppointmentStatusDonut({ totals }) {
  const radius = 56
  const strokeWidth = 18
  const circumference = 2 * Math.PI * radius
  const total = totals.total_appointments

  const segments = [
    { key: 'completed', label: 'Completed', value: totals.completed_appointments, color: CHART_COLORS.completed },
    { key: 'scheduled', label: 'Scheduled', value: totals.scheduled_appointments, color: CHART_COLORS.scheduled },
    { key: 'cancelled', label: 'Cancelled', value: totals.cancelled_appointments, color: CHART_COLORS.cancelled }
  ]

  let cumulativeFraction = 0

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 160 160"
          className="h-40 w-40 -rotate-90"
          role="img"
          aria-label="Appointment status distribution chart"
        >
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke={CHART_COLORS.track}
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments.map((segment) => {
              if (segment.value <= 0) return null
              const fraction = segment.value / total
              const dashLength = fraction * circumference
              const dashOffset = -cumulativeFraction * circumference
              cumulativeFraction += fraction
              return (
                <circle
                  key={segment.key}
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashLength} ${circumference}`}
                  strokeDashoffset={dashOffset}
                >
                  <title>{`${segment.label}: ${segment.value}`}</title>
                </circle>
              )
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-2xl font-medium tabular-nums text-ink">{total}</span>
          <span className="text-[11px] text-ink-muted">Total</span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-3">
        {segments.map((segment) => {
          const pct = total > 0 ? ((segment.value / total) * 100).toFixed(1) : '0.0'
          return (
            <div key={segment.key} className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-ink">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
                <span>{segment.label}</span>
              </div>
              <div className="font-mono text-xs tabular-nums text-ink-secondary">
                <span className="font-medium text-ink">{segment.value}</span> ({pct}%)
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Horizontal SVG progress bars illustrating weekly shift utilization per specialty.
 *
 * @param {object} props Component props.
 * @param {Array<object>} props.items Specialty shift utilization records.
 * @return {JSX.Element} Shift utilization chart.
 */
function ShiftUtilizationChart({ items }) {
  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-ink-secondary">
        No shift capacity records configured yet.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((item) => {
        const clampedPct = Math.min(100, Math.max(0, item.utilization_pct))
        const barColor =
          clampedPct >= 80
            ? CHART_COLORS.rating
            : clampedPct > 0
              ? CHART_COLORS.scheduled
              : CHART_COLORS.cancelled

        return (
          <div key={item.specialty_id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-ink">{item.specialty_name}</span>
              <span className="font-mono text-xs tabular-nums text-ink">
                {item.utilization_pct.toFixed(1)}%
              </span>
            </div>
            <svg
              viewBox="0 0 300 10"
              preserveAspectRatio="none"
              className="h-2.5 w-full rounded-full"
              role="img"
              aria-label={`${item.specialty_name} shift utilization ${item.utilization_pct.toFixed(1)} percent`}
            >
              <rect x="0" y="0" width="300" height="10" rx="5" fill={CHART_COLORS.track} />
              {clampedPct > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={(clampedPct / 100) * 300}
                  height="10"
                  rx="5"
                  fill={barColor}
                />
              )}
            </svg>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
              <span className="font-mono tabular-nums">
                {item.booked_slots} / {item.weekly_slot_capacity} slots used
              </span>
              <span className="font-mono tabular-nums">{item.weekly_shift_hours} h/week</span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Horizontal SVG comparison chart for average ratings across active doctors.
 *
 * @param {object} props Component props.
 * @param {Array<object>} props.items Doctor rating summaries.
 * @return {JSX.Element} Doctor rating comparison chart.
 */
function DoctorRatingsChart({ items }) {
  if (items.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-ink-secondary">
        No registered doctors available yet.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      {items.map((doc) => {
        const pct = Math.min(100, Math.max(0, (doc.average_rating / 5) * 100))
        return (
          <div key={doc.doctor_id}>
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <div className="min-w-0">
                <span className="text-sm font-medium text-ink">{doc.doctor_name}</span>
                <span className="ml-2 text-xs text-ink-muted">{doc.specialty_name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums text-ink">
                <Star className="h-3.5 w-3.5 fill-warning text-warning" strokeWidth={1.5} />
                <span>{doc.total_ratings > 0 ? doc.average_rating.toFixed(1) : '-'}</span>
                <span className="text-ink-muted">/ 5.0</span>
              </div>
            </div>
            <svg
              viewBox="0 0 300 10"
              preserveAspectRatio="none"
              className="h-2.5 w-full rounded-full"
              role="img"
              aria-label={`${doc.doctor_name} average rating ${doc.average_rating.toFixed(1)} out of 5`}
            >
              <rect x="0" y="0" width="300" height="10" rx="5" fill={CHART_COLORS.track} />
              {pct > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={(pct / 100) * 300}
                  height="10"
                  rx="5"
                  fill={CHART_COLORS.rating}
                />
              )}
            </svg>
            <div className="mt-1 flex items-center justify-between text-xs text-ink-muted">
              <span>
                {doc.total_ratings} {doc.total_ratings === 1 ? 'review' : 'reviews'}
              </span>
              <span>
                {doc.completed_appointments} completed {doc.completed_appointments === 1 ? 'appointment' : 'appointments'}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Administrative analytics dashboard showing clinic charts and full patient review logs.
 *
 * @return {JSX.Element} Admin analytics dashboard view.
 */
export default function AdminAnalytics() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [doctorFilter, setDoctorFilter] = useState('all')
  const [scoreFilter, setScoreFilter] = useState('all')

  useEffect(() => {
    let active = true
    async function loadAnalytics() {
      try {
        const res = await client.get('/admin/analytics')
        if (!active) return
        setData(res.data)
      } catch {
        if (!active) return
        setError('Failed to load clinic analytics.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadAnalytics()
    return () => {
      active = false
    }
  }, [])

  const filteredRatings = useMemo(() => {
    if (!data?.recent_ratings) return []
    return data.recent_ratings.filter((item) => {
      if (doctorFilter !== 'all' && String(item.doctor_id) !== doctorFilter) {
        return false
      }
      if (scoreFilter !== 'all' && String(item.score) !== scoreFilter) {
        return false
      }
      return true
    })
  }, [data, doctorFilter, scoreFilter])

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
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8">
          <h1 className="page-title">Clinic analytics</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Appointments per specialty, shift utilization, doctor ratings, and patient reviews
          </p>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="stat-card">
                <div className="text-xs text-ink-muted">Total appointments</div>
                <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
                  {data.totals.total_appointments}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {data.totals.completed_appointments} completed, {data.totals.scheduled_appointments} scheduled
                </div>
              </div>

              <div className="stat-card">
                <div className="text-xs text-ink-muted">Overall rating</div>
                <div className="mt-2 flex items-baseline gap-1 font-mono tabular-nums">
                  <span className="text-2xl font-medium text-ink">
                    {data.totals.total_ratings > 0
                      ? data.totals.overall_average_rating.toFixed(2)
                      : '-'}
                  </span>
                  <span className="text-xs text-ink-muted">/ 5.0</span>
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {data.totals.total_ratings} patient {data.totals.total_ratings === 1 ? 'review' : 'reviews'}
                </div>
              </div>

              <div className="stat-card">
                <div className="text-xs text-ink-muted">Active patients</div>
                <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
                  {data.totals.active_patients}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {data.totals.total_patients} registered accounts
                </div>
              </div>

              <div className="stat-card">
                <div className="text-xs text-ink-muted">Digitized prescriptions</div>
                <div className="mt-2 font-mono text-2xl font-medium tabular-nums text-ink">
                  {data.totals.total_prescriptions}
                </div>
                <div className="mt-1 text-xs text-ink-muted">
                  {data.totals.active_doctors} of {data.totals.total_doctors} doctors active
                </div>
              </div>
            </div>

            <div className="mb-6 grid gap-6 lg:grid-cols-12">
              <div className="card p-6 lg:col-span-7">
                <div className="mb-4 border-b border-line pb-3">
                  <h2 className="text-base font-medium text-ink">Appointments by specialty</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Breakdown of completed, scheduled, and cancelled appointments
                  </p>
                </div>
                <AppointmentsBySpecialtyChart items={data.appointments_by_specialty} />
              </div>

              <div className="card p-6 lg:col-span-5">
                <div className="mb-5 border-b border-line pb-3">
                  <h2 className="text-base font-medium text-ink">Status distribution</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Share of all clinic appointments by current status
                  </p>
                </div>
                <AppointmentStatusDonut totals={data.totals} />
              </div>
            </div>

            <div className="mb-6 grid gap-6 lg:grid-cols-2">
              <div className="card p-6">
                <div className="mb-5 border-b border-line pb-3">
                  <h2 className="text-base font-medium text-ink">Shift utilization by specialty</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Active slots in the 14-day window compared with weekly 30-minute shift capacity
                  </p>
                </div>
                <ShiftUtilizationChart items={data.shift_utilization} />
              </div>

              <div className="card p-6">
                <div className="mb-5 border-b border-line pb-3">
                  <h2 className="text-base font-medium text-ink">Doctor ratings</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Average patient satisfaction score per doctor
                  </p>
                </div>
                <DoctorRatingsChart items={data.doctor_ratings} />
              </div>
            </div>

            <div className="card">
              <div className="flex flex-col gap-3 border-b border-line p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-medium text-ink">Patient reviews</h2>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    Full administrative audit log including patient identity and appointment date
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <select
                      aria-label="Filter reviews by doctor"
                      value={doctorFilter}
                      onChange={(e) => setDoctorFilter(e.target.value)}
                      className="filter-select"
                    >
                      <option value="all">All doctors</option>
                      {data.doctor_ratings.map((doc) => (
                        <option key={doc.doctor_id} value={String(doc.doctor_id)}>
                          {doc.doctor_name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.5}
                    />
                  </div>

                  <div className="relative">
                    <select
                      aria-label="Filter reviews by score"
                      value={scoreFilter}
                      onChange={(e) => setScoreFilter(e.target.value)}
                      className="filter-select"
                    >
                      <option value="all">All scores</option>
                      {[5, 4, 3, 2, 1].map((s) => (
                        <option key={s} value={String(s)}>
                          {s} {s === 1 ? 'star' : 'stars'}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                      strokeWidth={1.5}
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead className="table-head">
                    <tr>
                      <th className="px-6 py-3 font-medium">Date</th>
                      <th className="px-6 py-3 font-medium">Doctor</th>
                      <th className="px-6 py-3 font-medium">Patient</th>
                      <th className="px-6 py-3 font-medium">Rating</th>
                      <th className="px-6 py-3 font-medium">Comment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredRatings.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="px-6 py-10 text-center text-sm text-ink-secondary">
                          No patient reviews match the selected filters.
                        </td>
                      </tr>
                    ) : (
                      filteredRatings.map((item) => (
                        <tr key={item.id} className="transition-colors duration-150 hover:bg-page/50">
                          <td className="whitespace-nowrap px-6 py-4 font-mono text-xs tabular-nums text-ink-secondary">
                            {formatDate(item.created_at)}
                          </td>
                          <td className="whitespace-nowrap px-6 py-4">
                            <div className="font-medium text-ink">{item.doctor_name}</div>
                            <div className="mt-0.5 text-xs text-ink-muted">{item.specialty_name}</div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-medium text-ink">{item.patient_name}</div>
                            <div className="mt-0.5 text-xs text-ink-secondary">{item.patient_email}</div>
                          </td>
                          <td className="whitespace-nowrap px-6 py-4">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`h-3.5 w-3.5 ${
                                    star <= item.score
                                      ? 'fill-warning text-warning'
                                      : 'text-line-strong'
                                  }`}
                                  strokeWidth={1.5}
                                />
                              ))}
                              <span className="ml-1 font-mono text-xs tabular-nums text-ink-secondary">
                                {item.score}/5
                              </span>
                            </div>
                          </td>
                          <td className="max-w-md px-6 py-4 text-sm text-ink-secondary">
                            {item.comment ? item.comment : <span className="text-ink-muted">No written comment.</span>}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
