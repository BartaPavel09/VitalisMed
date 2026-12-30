import { useState, useEffect } from 'react'
import { AlertCircle, AlertTriangle, ArrowLeft, CalendarPlus, ChevronDown, FileText, Plus, Search, Star, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDateTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'
import { APPOINTMENT_STATUS_DOT, OCR_ENGINE_LABELS, URGENCY_DOT } from '../../utils/statusStyles'
import MedicationScheduleList from '../../components/MedicationScheduleList'

const getLocalDateKey = (dateStr) => {
  const date = new Date(dateStr)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Patient appointments page with multi-select cancellation toolbar,
 * read-only appointment details modal, watermarked prescription viewer, and doctor rating flow.
 *
 * @return {JSX.Element} Patient appointments table view.
 */
export default function PatientAppointments() {
  const [appointments, setAppointments] = useState([])
  const [selectedIds, setSelectedIds] = useState([])
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [urgencyFilter, setUrgencyFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [pageSize, setPageSize] = useState('10')
  const [currentPage, setCurrentPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  const [detailAppt, setDetailAppt] = useState(null)
  const [prescriptionImageUrl, setPrescriptionImageUrl] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)

  const [ratingModalAppt, setRatingModalAppt] = useState(null)
  const [ratingScore, setRatingScore] = useState(5)
  const [ratingComment, setRatingComment] = useState('')
  const [ratingSubmitting, setRatingSubmitting] = useState(false)
  const [ratingError, setRatingError] = useState('')

  const fetchAppointments = async () => {
    setError('')
    try {
      const res = await client.get('/patient/appointments')
      setAppointments(res.data)
      setSelectedIds((prev) =>
        prev.filter((id) => res.data.some((a) => a.id === id && a.can_cancel))
      )
      return res.data
    } catch {
      setError('Failed to load patient appointments.')
      return null
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    async function loadInitialAppointments() {
      try {
        const res = await client.get('/patient/appointments')
        setAppointments(res.data)
      } catch {
        setError('Failed to load patient appointments.')
      } finally {
        setLoading(false)
      }
    }

    loadInitialAppointments()
  }, [])

  useEffect(() => {
    let active = true
    let activeObjectUrl = null

    async function loadWatermarkedImage() {
      if (!detailAppt?.has_watermarked_image) {
        setPrescriptionImageUrl('')
        return
      }
      try {
        const res = await client.get(`/prescriptions/appointments/${detailAppt.id}/image`, {
          responseType: 'blob'
        })
        if (!active) return
        activeObjectUrl = window.URL.createObjectURL(res.data)
        setPrescriptionImageUrl(activeObjectUrl)
      } catch {
        if (!active) return
        setPrescriptionImageUrl('')
      }
    }

    loadWatermarkedImage()

    return () => {
      active = false
      if (activeObjectUrl) {
        window.URL.revokeObjectURL(activeObjectUrl)
      }
    }
  }, [detailAppt])

  const hasActiveFilters = Boolean(
    searchQuery.trim() || statusFilter !== 'all' || urgencyFilter !== 'all' || dateFrom || dateTo
  )

  const clearFilters = () => {
    setSearchQuery('')
    setStatusFilter('all')
    setUrgencyFilter('all')
    setDateFrom('')
    setDateTo('')
    setCurrentPage(1)
    setSelectedIds([])
  }

  const filteredAppointments = appointments.filter((a) => {
    const query = searchQuery.trim().toLowerCase()
    if (query) {
      const haystack = `${a.doctor_name || ''} ${a.specialty_name || ''} ${a.symptoms || ''}`.toLowerCase()
      if (!haystack.includes(query)) return false
    }
    if (statusFilter !== 'all' && a.status !== statusFilter) return false
    if (urgencyFilter !== 'all' && a.triage_urgency !== urgencyFilter) return false
    if (dateFrom || dateTo) {
      const apptDay = getLocalDateKey(a.appointment_date)
      if (dateFrom && apptDay < dateFrom) return false
      if (dateTo && apptDay > dateTo) return false
    }
    return true
  })

  const totalFiltered = filteredAppointments.length
  const numericPageSize = pageSize === 'all' ? totalFiltered || 1 : Number(pageSize)
  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(totalFiltered / numericPageSize))
  const safePage = Math.min(currentPage, totalPages)
  const startIndex = pageSize === 'all' ? 0 : (safePage - 1) * numericPageSize
  const visibleAppointments =
    pageSize === 'all'
      ? filteredAppointments
      : filteredAppointments.slice(startIndex, startIndex + numericPageSize)

  const cancellableAppointments = visibleAppointments.filter((a) => a.can_cancel)
  const selectedAppointments = visibleAppointments.filter((a) => selectedIds.includes(a.id))
  const hasSelection = selectedAppointments.length > 0
  const allCancellableChecked =
    cancellableAppointments.length > 0 &&
    cancellableAppointments.every((a) => selectedIds.includes(a.id))

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    if (allCancellableChecked) {
      setSelectedIds([])
    } else {
      setSelectedIds(cancellableAppointments.map((a) => a.id))
    }
  }

  const handleConfirmCancel = async () => {
    setSubmitting(true)
    setError('')
    setActionMessage('')
    let cancelledCount = 0
    let firstError = ''

    for (const appt of selectedAppointments) {
      try {
        await client.patch(`/patient/appointments/${appt.id}/cancel`)
        cancelledCount += 1
      } catch (err) {
        if (!firstError) {
          firstError = extractApiError(err, 'Failed to cancel appointment.')
        }
      }
    }

    await fetchAppointments()
    setSelectedIds([])
    setConfirmCancel(false)
    setSubmitting(false)

    if (firstError) {
      setError(firstError)
    }
    if (cancelledCount > 0) {
      setActionMessage(
        cancelledCount === 1
          ? 'Appointment cancelled'
          : `${cancelledCount} appointments cancelled`
      )
    }
  }

  const handleDownloadIcs = async (id) => {
    setError('')
    try {
      const res = await client.get(`/patient/appointments/${id}/ics`, { responseType: 'blob' })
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

  const handleDownloadMedicationIcs = async (id) => {
    setError('')
    try {
      const res = await client.get(`/prescriptions/appointments/${id}/medication-ics`, {
        responseType: 'blob'
      })
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/calendar' }))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `vitalismed-medication-${id}.ics`)
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch {
      setError('Failed to download medication calendar reminders.')
    }
  }

  const openRatingModal = (appt) => {
    setDetailAppt(null)
    setRatingModalAppt(appt)
    setRatingScore(5)
    setRatingComment('')
    setRatingError('')
  }

  const handleRatingSubmit = async (e) => {
    e.preventDefault()
    if (!ratingModalAppt) return
    setRatingSubmitting(true)
    setRatingError('')
    try {
      await client.post(`/patient/appointments/${ratingModalAppt.id}/ratings`, {
        score: ratingScore,
        comment: ratingComment ? ratingComment.trim() : null
      })
      setRatingModalAppt(null)
      setActionMessage('Rating submitted. Thank you for your feedback.')
      await fetchAppointments()
    } catch (err) {
      setRatingError(extractApiError(err, 'Failed to submit rating.'))
    } finally {
      setRatingSubmitting(false)
    }
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link to="/patient/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="page-title">Appointments</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Select a row to view details, prescriptions, and reminders, or check eligible appointments to cancel
            </p>
          </div>
          <Link to="/patient/book" className="btn-primary gap-2 focus-visible:ring-offset-page">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Book appointment</span>
          </Link>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div className="alert-success mb-6 p-4">
            {actionMessage}
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-sm font-medium text-ink">
                  {hasSelection ? (
                    <>
                      <span className="font-mono tabular-nums">{selectedAppointments.length}</span> selected
                    </>
                  ) : (
                    'Scheduled and past appointments'
                  )}
                </span>
                {hasSelection && (
                  <span className="font-mono text-xs text-ink-muted">
                    Cancellation deadline: 24h in advance
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={!hasSelection || submitting}
                onClick={() => setConfirmCancel(true)}
                className="btn-danger"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Cancel</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-b border-line bg-page/40 px-5 py-3">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([])
                  }}
                  placeholder="Search doctor, specialty, or symptoms"
                  aria-label="Search appointments"
                  className="filter-input w-full pl-8"
                />
              </div>

              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([])
                  }}
                  aria-label="Filter by status"
                  className="filter-select"
                >
                  <option value="all">All statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
              </div>

              <div className="relative">
                <select
                  value={urgencyFilter}
                  onChange={(e) => {
                    setUrgencyFilter(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([])
                  }}
                  aria-label="Filter by urgency"
                  className="filter-select"
                >
                  <option value="all">All urgencies</option>
                  <option value="emergency">Emergency</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([])
                  }}
                  aria-label="From date"
                  title="From date"
                  className="filter-input px-2.5 font-mono"
                />
                <span className="text-xs text-ink-muted">–</span>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value)
                    setCurrentPage(1)
                    setSelectedIds([])
                  }}
                  aria-label="To date"
                  title="To date"
                  className="filter-input px-2.5 font-mono"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="patient-page-size" className="text-xs text-ink-muted">Rows</label>
                <div className="relative">
                  <select
                    id="patient-page-size"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(e.target.value)
                      setCurrentPage(1)
                      setSelectedIds([])
                    }}
                    className="filter-select pl-2.5 pr-7 font-mono"
                  >
                    <option value="10">10</option>
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="all">All</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition-colors duration-150 hover:bg-subtle hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Clear filters</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="table-base">
                <thead className="table-head">
                  <tr>
                    <th className="w-12 py-3 pl-5 pr-2">
                      <input
                        type="checkbox"
                        checked={allCancellableChecked}
                        disabled={cancellableAppointments.length === 0}
                        onChange={toggleSelectAll}
                        aria-label="Select all cancellable appointments"
                        className="checkbox-field"
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Doctor & specialty</th>
                    <th className="px-4 py-3 font-medium">Date & time</th>
                    <th className="px-4 py-3 font-medium">Symptoms</th>
                    <th className="px-4 py-3 font-medium">Prescription</th>
                    <th className="py-3 pl-4 pr-5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        {appointments.length === 0
                          ? 'No appointments scheduled yet. Select "Book appointment" to schedule one.'
                          : 'No appointments match the selected filters.'}
                      </td>
                    </tr>
                  ) : (
                    visibleAppointments.map((a) => {
                      const isSelected = selectedIds.includes(a.id)
                      const locked24h = a.status === 'scheduled' && !a.can_cancel

                      return (
                        <tr
                          key={a.id}
                          onClick={() => setDetailAppt(a)}
                          className={`cursor-pointer transition-colors duration-150 ${
                            isSelected ? 'bg-primary-soft/60' : 'hover:bg-page/60'
                          }`}
                        >
                          <td
                            className="py-4 pl-5 pr-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={!a.can_cancel}
                              onChange={() => toggleSelectOne(a.id)}
                              title={locked24h ? 'Cannot cancel less than 24h prior' : undefined}
                              aria-label={`Select appointment with ${a.doctor_name}`}
                              className="checkbox-field"
                            />
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium text-ink">{a.doctor_name}</div>
                            <div className="mt-0.5 text-xs text-ink-secondary">{a.specialty_name}</div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            <div className="font-mono text-xs tabular-nums text-ink">
                              {formatDateTime(a.appointment_date)}
                            </div>
                            {locked24h && (
                              <div className="mt-0.5 font-mono text-xs text-ink-muted">
                                Cancel locked (&lt;24h)
                              </div>
                            )}
                          </td>
                          <td className="max-w-[260px] truncate px-4 py-4 text-xs text-ink-secondary">
                            {a.symptoms || 'None specified'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-xs">
                            {a.has_prescription ? (
                              <span className="inline-flex items-center gap-1.5 text-ink">
                                <FileText className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                                <span>Available</span>
                              </span>
                            ) : (
                              <span className="text-ink-muted">None</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-4 pl-4 pr-5">
                            <div className="flex items-center gap-3">
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-ink">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    APPOINTMENT_STATUS_DOT[a.status] || 'bg-neutral-dot'
                                  }`}
                                />
                                <span>{a.status}</span>
                              </span>
                              {a.has_rating && (
                                <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-ink-secondary">
                                  <Star className="h-3 w-3 fill-warning text-warning" strokeWidth={1.5} />
                                  <span>{a.rating_score}/5</span>
                                </span>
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

            {totalFiltered > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-page/40 px-5 py-3 text-xs text-ink-secondary">
                <span className="font-mono tabular-nums">
                  {startIndex + 1}–{Math.min(startIndex + visibleAppointments.length, totalFiltered)} of {totalFiltered}
                </span>

                {pageSize !== 'all' && totalPages > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setCurrentPage(safePage - 1)
                        setSelectedIds([])
                      }}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      Previous
                    </button>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setCurrentPage(safePage + 1)
                        setSelectedIds([])
                      }}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {detailAppt && (
          <div className="modal-backdrop">
            <div className="modal-panel flex max-h-[90vh] max-w-2xl flex-col overflow-hidden">
              <div className="flex items-start justify-between border-b border-line px-6 py-4">
                <div>
                  <h3 className="text-lg font-medium text-ink">Appointment details</h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-secondary">
                    <span>{detailAppt.doctor_name}</span>
                    <span className="text-ink-muted">{detailAppt.specialty_name}</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {formatDateTime(detailAppt.appointment_date)}
                    </span>
                    {detailAppt.ocr_engine_used && (
                      <span className="font-mono text-ink-muted">
                        OCR: {OCR_ENGINE_LABELS[detailAppt.ocr_engine_used] || detailAppt.ocr_engine_used}
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailAppt(null)}
                  aria-label="Close modal"
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                <div className="panel-inset flex flex-wrap items-center justify-between gap-3 bg-page/70 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium capitalize text-ink">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          APPOINTMENT_STATUS_DOT[detailAppt.status] || 'bg-neutral-dot'
                        }`}
                      />
                      <span>{detailAppt.status}</span>
                    </span>
                    {detailAppt.triage_urgency && (
                      <span className="inline-flex items-center gap-1.5 text-xs capitalize text-ink-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            URGENCY_DOT[detailAppt.triage_urgency] || 'bg-ink-muted'
                          }`}
                        />
                        <span>Urgency: {detailAppt.triage_urgency}</span>
                      </span>
                    )}
                  </div>
                  {detailAppt.status === 'scheduled' && (
                    <button
                      type="button"
                      onClick={() => handleDownloadIcs(detailAppt.id)}
                      className="btn-secondary h-8 px-3 text-xs"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-ink-secondary" strokeWidth={1.5} />
                      <span>Add to calendar (.ics)</span>
                    </button>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-medium text-ink-muted">Reported symptoms</h4>
                  <p className="panel-inset mt-1.5 bg-page/60 p-3.5 text-sm text-ink">
                    {detailAppt.symptoms || 'No symptoms specified'}
                  </p>
                </div>

                <div className="border-t border-line pt-5">
                  <h4 className="mb-3 text-sm font-medium text-ink">Diagnosis & prescription</h4>

                  {detailAppt.has_prescription ? (
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs text-ink-muted">Diagnosis</div>
                        <p className="panel-inset mt-1 p-3.5 text-sm font-medium text-ink">
                          {detailAppt.diagnosis || 'No formal diagnosis noted'}
                        </p>
                      </div>

                      <div>
                        <div className="text-xs text-ink-muted">Medication administration instructions</div>
                        <p className="panel-inset mt-1 whitespace-pre-line p-3.5 text-sm text-ink">
                          {detailAppt.medication_instructions || 'No prescription instructions'}
                        </p>
                      </div>

                      {detailAppt.medication_schedule?.length > 0 && (
                        <div>
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs text-ink-muted">Medication reminder schedule</div>
                            <button
                              type="button"
                              onClick={() => handleDownloadMedicationIcs(detailAppt.id)}
                              className="btn-primary h-8 px-3 text-xs"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                              <span>Download reminders (.ics)</span>
                            </button>
                          </div>
                          <MedicationScheduleList medications={detailAppt.medication_schedule} />
                        </div>
                      )}

                      {prescriptionImageUrl && (
                        <div>
                          <div className="mb-1.5 text-xs text-ink-muted">
                            Watermarked prescription scan (reference copy)
                          </div>
                          <div className="panel-inset overflow-hidden">
                            <img
                              src={prescriptionImageUrl}
                              alt="Watermarked prescription reference copy"
                              className="max-h-72 w-full object-contain"
                            />
                          </div>
                        </div>
                      )}

                      <div className="panel-inset p-3 text-xs leading-relaxed text-ink-secondary">
                        Informational reference only. Watermarked copies support medication reminders and cannot be used at a pharmacy. Always present the signed original paper prescription.
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-line-strong bg-page/60 p-5 text-center text-sm text-ink-secondary">
                      No diagnosis or prescription available yet.
                    </div>
                  )}
                </div>

                {detailAppt.status === 'completed' && detailAppt.has_rating && (
                  <div className="border-t border-line pt-5">
                    <div className="text-xs font-medium text-ink-muted">Your rating</div>
                    <div className="panel-inset mt-2 bg-page/70 p-4">
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-4 w-4 ${
                              star <= detailAppt.rating_score
                                ? 'fill-warning text-warning'
                                : 'text-line-strong'
                            }`}
                            strokeWidth={1.5}
                          />
                        ))}
                        <span className="ml-1 font-mono text-xs tabular-nums text-ink-secondary">
                          {detailAppt.rating_score}/5
                        </span>
                      </div>
                      {detailAppt.rating_comment && (
                        <p className="mt-2 text-sm text-ink">{detailAppt.rating_comment}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-page/70 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setDetailAppt(null)}
                  className="btn-secondary h-9 text-xs"
                >
                  Close
                </button>
                {detailAppt.status === 'completed' && !detailAppt.has_rating && (
                  <button
                    type="button"
                    onClick={() => openRatingModal(detailAppt)}
                    className="btn-primary h-9 text-xs"
                  >
                    <Star className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Rate doctor</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {confirmCancel && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.5} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-medium text-ink">
                    Cancel {selectedAppointments.length === 1 ? 'appointment' : `${selectedAppointments.length} appointments`}?
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    This will cancel the selected scheduled {selectedAppointments.length === 1 ? 'appointment' : 'appointments'}. This action cannot be undone.
                  </p>
                </div>
              </div>

              <div className="panel-inset mt-4 max-h-40 divide-y divide-line overflow-y-auto bg-page/70">
                {selectedAppointments.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-ink">{item.doctor_name}</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {formatDateTime(item.appointment_date)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmCancel(false)}
                  className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                >
                  Go back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmCancel}
                  className="btn-danger-solid"
                >
                  {submitting ? 'Cancelling...' : 'Confirm cancellation'}
                </button>
              </div>
            </div>
          </div>
        )}

        {ratingModalAppt && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-start justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-lg font-medium text-ink">Rate doctor</h3>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-secondary">
                    <span>
                      {ratingModalAppt.doctor_name?.startsWith('Dr.')
                        ? ratingModalAppt.doctor_name
                        : `Dr. ${ratingModalAppt.doctor_name}`}
                    </span>
                    <span className="text-ink-muted">{ratingModalAppt.specialty_name}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRatingModalAppt(null)}
                  className="btn-icon-close"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              {ratingError && (
                <div className="alert-error mt-4 items-center gap-2 p-3 text-xs">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{ratingError}</span>
                </div>
              )}

              <form onSubmit={handleRatingSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-ink">Score</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRatingScore(star)}
                        className="rounded-lg p-1 transition-colors duration-150 hover:bg-subtle"
                      >
                        <Star
                          className={`h-6 w-6 transition-colors duration-150 ${
                            star <= ratingScore
                              ? 'fill-warning text-warning'
                              : 'text-line-strong'
                          }`}
                          strokeWidth={1.5}
                        />
                      </button>
                    ))}
                    <span className="ml-2 font-mono text-sm tabular-nums text-ink-secondary">
                      {ratingScore} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="rating-comment" className="mb-1.5 block text-sm font-medium text-ink">
                    Comment (optional)
                  </label>
                  <textarea
                    id="rating-comment"
                    rows={4}
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Share details about your medical appointment"
                    maxLength={1000}
                    className="textarea-field"
                  />
                  <div className="mt-1 text-right font-mono text-xs tabular-nums text-ink-muted">
                    {ratingComment.length}/1000
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRatingModalAppt(null)}
                    disabled={ratingSubmitting}
                    className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ratingSubmitting}
                    className="btn-primary h-9 text-xs"
                  >
                    {ratingSubmitting ? 'Submitting...' : 'Submit rating'}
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
