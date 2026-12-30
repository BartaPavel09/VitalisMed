import { useState, useEffect } from 'react'
import { AlertCircle, AlertTriangle, ArrowLeft, Check, ChevronDown, FileText, Search, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDateTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'
import { APPOINTMENT_STATUS_DOT, OCR_ENGINE_LABELS, URGENCY_DOT } from '../../utils/statusStyles'
import PrescriptionOcrModal from '../../components/PrescriptionOcrModal'
import MedicationScheduleList from '../../components/MedicationScheduleList'

const isWithin24Hours = (appointmentDate) =>
  new Date(appointmentDate) - new Date() < 24 * 3600 * 1000

const hasAppointmentStarted = (appointmentDate) =>
  new Date() >= new Date(appointmentDate)

const getLocalDateKey = (dateStr) => {
  const date = new Date(dateStr)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const hasPrescriptionInfo = (appointment) =>
  Boolean(
    appointment.has_prescription &&
      (appointment.diagnosis?.trim() || appointment.medication_instructions?.trim())
  )

/**
 * Doctor appointment management page with multi-select top toolbar actions,
 * confirmation prompts, and an appointment details modal linked to prescription OCR editing.
 *
 * @return {JSX.Element} Doctor appointments management view.
 */
export default function DoctorAppointments() {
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
  const [actionSuccess, setActionSuccess] = useState('')

  const [detailAppt, setDetailAppt] = useState(null)
  const [detailPrescription, setDetailPrescription] = useState(null)
  const [detailImageUrl, setDetailImageUrl] = useState('')
  const [loadingDetail, setLoadingDetail] = useState(false)

  const [editingPrescriptionAppt, setEditingPrescriptionAppt] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)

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

  useEffect(() => {
    let active = true
    let objectUrl = null

    async function loadDetailPrescription() {
      if (!detailAppt || !detailAppt.has_prescription) {
        setDetailPrescription(null)
        setDetailImageUrl('')
        setLoadingDetail(false)
        return
      }

      setLoadingDetail(true)
      try {
        const res = await client.get(`/prescriptions/appointments/${detailAppt.id}`)
        if (!active) return
        setDetailPrescription(res.data)

        if (res.data.has_watermarked_image) {
          const imgRes = await client.get(`/prescriptions/appointments/${detailAppt.id}/image`, {
            responseType: 'blob'
          })
          if (!active) return
          objectUrl = window.URL.createObjectURL(imgRes.data)
          setDetailImageUrl(objectUrl)
        } else {
          setDetailImageUrl('')
        }
      } catch {
        if (!active) return
        setDetailPrescription(null)
        setDetailImageUrl('')
      } finally {
        if (active) setLoadingDetail(false)
      }
    }

    loadDetailPrescription()

    return () => {
      active = false
      if (objectUrl) {
        window.URL.revokeObjectURL(objectUrl)
      }
    }
  }, [detailAppt])

  const fetchAppointments = async () => {
    setError('')
    try {
      const res = await client.get('/doctor/appointments')
      setAppointments(res.data)
      setSelectedIds((prev) =>
        prev.filter((id) => res.data.some((a) => a.id === id && a.status === 'scheduled'))
      )
      return res.data
    } catch {
      setError('Failed to load appointments.')
      return null
    } finally {
      setLoading(false)
    }
  }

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
      const haystack = `${a.patient_name || ''} ${a.patient_email || ''} ${a.symptoms || ''}`.toLowerCase()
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

  const selectableAppointments = visibleAppointments.filter((a) => a.status === 'scheduled')
  const selectedAppointments = visibleAppointments.filter((a) => selectedIds.includes(a.id))
  const hasSelection = selectedAppointments.length > 0
  const hasLockedSelected = selectedAppointments.some((a) => isWithin24Hours(a.appointment_date))
  const hasUnstartedSelected = selectedAppointments.some((a) => !hasAppointmentStarted(a.appointment_date))
  const allSelectableChecked =
    selectableAppointments.length > 0 &&
    selectableAppointments.every((a) => selectedIds.includes(a.id))

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const toggleSelectAll = () => {
    if (allSelectableChecked) {
      setSelectedIds([])
    } else {
      setSelectedIds(selectableAppointments.map((a) => a.id))
    }
  }

  const runCompleteSelected = async (targetAppointments) => {
    setSubmitting(true)
    setError('')
    setActionSuccess('')
    let completedCount = 0
    let firstError = ''

    for (const appt of targetAppointments) {
      try {
        await client.patch(`/doctor/appointments/${appt.id}/complete`)
        completedCount += 1
      } catch (err) {
        if (!firstError) {
          firstError = extractApiError(err, 'Failed to complete appointment.')
        }
      }
    }

    await fetchAppointments()
    setSelectedIds([])
    setConfirmAction(null)
    setSubmitting(false)

    if (firstError) {
      setError(firstError)
    }
    if (completedCount > 0) {
      setActionSuccess(
        completedCount === 1
          ? 'Appointment marked as completed'
          : `${completedCount} appointments marked as completed`
      )
    }
  }

  const runCancelSelected = async (targetAppointments) => {
    setSubmitting(true)
    setError('')
    setActionSuccess('')
    let cancelledCount = 0
    let firstError = ''

    for (const appt of targetAppointments) {
      try {
        await client.patch(`/doctor/appointments/${appt.id}/cancel`)
        cancelledCount += 1
      } catch (err) {
        if (!firstError) {
          firstError = extractApiError(
            err,
            'Failed to cancel appointment. Cancellation deadline is 24 hours in advance.'
          )
        }
      }
    }

    await fetchAppointments()
    setSelectedIds([])
    setConfirmAction(null)
    setSubmitting(false)

    if (firstError) {
      setError(firstError)
    }
    if (cancelledCount > 0) {
      setActionSuccess(
        cancelledCount === 1
          ? 'Appointment cancelled'
          : `${cancelledCount} appointments cancelled`
      )
    }
  }

  const handleCompleteClick = () => {
    if (!hasSelection) return
    const missingInfo = selectedAppointments.filter((a) => !hasPrescriptionInfo(a))
    if (missingInfo.length > 0) {
      setConfirmAction({
        type: 'complete',
        targets: selectedAppointments,
        missingInfo
      })
      return
    }
    runCompleteSelected(selectedAppointments)
  }

  const handleCancelClick = () => {
    if (!hasSelection || hasLockedSelected) return
    setConfirmAction({
      type: 'cancel',
      targets: selectedAppointments
    })
  }

  const openPrescriptionEditor = (appt) => {
    setDetailAppt(null)
    setEditingPrescriptionAppt(appt)
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link to="/doctor/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="page-title">Patient appointments</h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Select a row to view details or manage prescriptions, or check scheduled appointments to complete or cancel
            </p>
          </div>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {actionSuccess && (
          <div className="alert-success mb-6 p-4">
            {actionSuccess}
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
              <div className="text-sm font-medium text-ink">
                {hasSelection ? (
                  <span>
                    <span className="font-mono tabular-nums">{selectedAppointments.length}</span> selected
                  </span>
                ) : (
                  <span>All appointments</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={!hasSelection || hasUnstartedSelected || submitting}
                  title={
                    hasUnstartedSelected
                      ? 'One or more selected appointments have not started yet and cannot be completed'
                      : 'Mark selected appointments as completed'
                  }
                  onClick={handleCompleteClick}
                  className="btn-primary h-9 px-3.5 text-xs"
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Complete</span>
                </button>

                <button
                  type="button"
                  disabled={!hasSelection || hasLockedSelected || submitting}
                  title={
                    hasLockedSelected
                      ? 'One or more selected appointments are within 24 hours and cannot be cancelled'
                      : 'Cancel selected appointments'
                  }
                  onClick={handleCancelClick}
                  className="btn-danger"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Cancel</span>
                </button>
              </div>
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
                  placeholder="Search patient or symptoms"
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
                <label htmlFor="doctor-page-size" className="text-xs text-ink-muted">Rows</label>
                <div className="relative">
                  <select
                    id="doctor-page-size"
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
                        checked={allSelectableChecked}
                        disabled={selectableAppointments.length === 0}
                        onChange={toggleSelectAll}
                        aria-label="Select all scheduled appointments"
                        className="checkbox-field"
                      />
                    </th>
                    <th className="px-4 py-3 font-medium">Patient</th>
                    <th className="px-4 py-3 font-medium">Date & time</th>
                    <th className="px-4 py-3 font-medium">Symptoms & triage</th>
                    <th className="px-4 py-3 font-medium">Prescription</th>
                    <th className="py-3 pl-4 pr-5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredAppointments.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        {appointments.length === 0
                          ? 'No appointments recorded yet.'
                          : 'No appointments match the selected filters.'}
                      </td>
                    </tr>
                  ) : (
                    visibleAppointments.map((a) => {
                      const isSelectable = a.status === 'scheduled'
                      const isSelected = selectedIds.includes(a.id)
                      const locked24h = isSelectable && isWithin24Hours(a.appointment_date)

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
                              disabled={!isSelectable}
                              onChange={() => toggleSelectOne(a.id)}
                              aria-label={`Select appointment for ${a.patient_name}`}
                              className="checkbox-field"
                            />
                          </td>
                          <td className="px-4 py-4">
                            <div className="font-medium text-ink">{a.patient_name}</div>
                            <div className="mt-0.5 text-xs text-ink-secondary">{a.patient_email}</div>
                            {a.patient_phone && (
                              <div className="font-mono text-xs tabular-nums text-ink-muted">
                                {a.patient_phone}
                              </div>
                            )}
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
                          <td className="max-w-[260px] px-4 py-4">
                            <p className="truncate text-xs text-ink-secondary">{a.symptoms || 'None specified'}</p>
                            {a.triage_urgency && (
                              <span className="mt-1 inline-flex items-center gap-1.5 text-xs capitalize text-ink">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    URGENCY_DOT[a.triage_urgency] || 'bg-ink-muted'
                                  }`}
                                />
                                <span>Urgency: {a.triage_urgency}</span>
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-xs">
                            {a.has_prescription ? (
                              <span className="inline-flex items-center gap-1.5 text-ink">
                                <FileText className="h-3.5 w-3.5 text-success" strokeWidth={1.5} />
                                <span>Added</span>
                              </span>
                            ) : (
                              <span className="text-ink-muted">None</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap py-4 pl-4 pr-5">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-ink">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  APPOINTMENT_STATUS_DOT[a.status] || 'bg-neutral-dot'
                                }`}
                              />
                              <span>{a.status}</span>
                            </span>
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
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-secondary">
                    <span>{detailAppt.patient_name}</span>
                    <span className="font-mono tabular-nums text-ink-muted">
                      {formatDateTime(detailAppt.appointment_date)}
                    </span>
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
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="panel-inset bg-page/70 p-4">
                    <div className="text-xs text-ink-muted">Patient</div>
                    <div className="mt-1 text-sm font-medium text-ink">{detailAppt.patient_name}</div>
                    <div className="mt-0.5 text-xs text-ink-secondary">{detailAppt.patient_email}</div>
                    {detailAppt.patient_phone && (
                      <div className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                        {detailAppt.patient_phone}
                      </div>
                    )}
                  </div>

                  <div className="panel-inset bg-page/70 p-4">
                    <div className="text-xs text-ink-muted">Status & triage</div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium capitalize text-ink">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          APPOINTMENT_STATUS_DOT[detailAppt.status] || 'bg-neutral-dot'
                        }`}
                      />
                      <span>{detailAppt.status}</span>
                    </div>
                    {detailAppt.triage_urgency && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs capitalize text-ink-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            URGENCY_DOT[detailAppt.triage_urgency] || 'bg-ink-muted'
                          }`}
                        />
                        <span>Urgency: {detailAppt.triage_urgency}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-medium text-ink-muted">Reported symptoms</h4>
                  <p className="panel-inset mt-1.5 bg-page/60 p-3.5 text-sm text-ink">
                    {detailAppt.symptoms || 'No symptoms specified'}
                  </p>
                </div>

                <div className="border-t border-line pt-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-medium text-ink">Diagnosis & prescription</h4>
                    {detailPrescription?.ocr_engine_used && (
                      <span className="font-mono text-xs text-ink-muted">
                        OCR: {OCR_ENGINE_LABELS[detailPrescription.ocr_engine_used] || detailPrescription.ocr_engine_used}
                      </span>
                    )}
                  </div>

                  {loadingDetail ? (
                    <div className="flex h-24 items-center justify-center">
                      <div className="spinner h-6 w-6"></div>
                    </div>
                  ) : detailAppt.has_prescription && detailPrescription ? (
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs text-ink-muted">Diagnosis</div>
                        <p className="panel-inset mt-1 p-3.5 text-sm font-medium text-ink">
                          {detailPrescription.diagnosis || 'No formal diagnosis noted'}
                        </p>
                      </div>

                      <div>
                        <div className="text-xs text-ink-muted">Medication administration instructions</div>
                        <p className="panel-inset mt-1 whitespace-pre-line p-3.5 text-sm text-ink">
                          {detailPrescription.medication_instructions || 'No prescription instructions'}
                        </p>
                      </div>

                      {detailPrescription.medication_schedule?.length > 0 && (
                        <div>
                          <div className="mb-2 text-xs text-ink-muted">Medication schedule</div>
                          <MedicationScheduleList
                            medications={detailPrescription.medication_schedule}
                          />
                        </div>
                      )}

                      {detailImageUrl && (
                        <div>
                          <div className="mb-1.5 text-xs text-ink-muted">
                            Watermarked prescription scan (reference copy)
                          </div>
                          <div className="panel-inset overflow-hidden">
                            <img
                              src={detailImageUrl}
                              alt="Watermarked prescription reference copy"
                              className="max-h-72 w-full object-contain"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-line-strong bg-page/60 p-5 text-center text-sm text-ink-secondary">
                      No diagnosis or prescription added yet.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-page/70 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setDetailAppt(null)}
                  className="btn-secondary h-9 text-xs"
                >
                  Close
                </button>
                {detailAppt.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => openPrescriptionEditor(detailAppt)}
                    className="btn-primary h-9 text-xs"
                  >
                    <FileText className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>
                      {detailAppt.has_prescription ? 'Edit prescription' : 'Add prescription'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {confirmAction && (
          <div className="modal-backdrop">
            <div className="modal-panel max-w-md p-6">
              <div className="flex items-start gap-3">
                <AlertTriangle
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    confirmAction.type === 'cancel' ? 'text-danger' : 'text-warning'
                  }`}
                  strokeWidth={1.5}
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-medium text-ink">
                    {confirmAction.type === 'complete'
                      ? 'Complete without diagnosis or prescription?'
                      : `Cancel ${confirmAction.targets.length === 1 ? 'appointment' : `${confirmAction.targets.length} appointments`}?`}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
                    {confirmAction.type === 'complete'
                      ? `${confirmAction.missingInfo.length} of ${confirmAction.targets.length} selected ${confirmAction.targets.length === 1 ? 'appointment has' : 'appointments have'} no diagnosis or prescription filled in. Complete anyway?`
                      : `This will cancel the selected scheduled ${confirmAction.targets.length === 1 ? 'appointment' : 'appointments'}. This action cannot be undone.`}
                  </p>
                </div>
              </div>

              <div className="panel-inset mt-4 max-h-40 divide-y divide-line overflow-y-auto bg-page/70">
                {(confirmAction.type === 'complete'
                  ? confirmAction.missingInfo
                  : confirmAction.targets
                ).map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-ink">{item.patient_name}</span>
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
                  onClick={() => setConfirmAction(null)}
                  className="btn-secondary h-9 text-xs text-ink-secondary hover:text-ink"
                >
                  Go back
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() =>
                    confirmAction.type === 'complete'
                      ? runCompleteSelected(confirmAction.targets)
                      : runCancelSelected(confirmAction.targets)
                  }
                  className={
                    confirmAction.type === 'complete'
                      ? 'btn-primary h-9 text-xs'
                      : 'btn-danger-solid'
                  }
                >
                  {submitting
                    ? 'Processing...'
                    : confirmAction.type === 'complete'
                      ? 'Complete anyway'
                      : 'Confirm cancellation'}
                </button>
              </div>
            </div>
          </div>
        )}

        {editingPrescriptionAppt && (
          <PrescriptionOcrModal
            appointment={editingPrescriptionAppt}
            onClose={() => setEditingPrescriptionAppt(null)}
            onSaved={async (message) => {
              const savedId = editingPrescriptionAppt.id
              setEditingPrescriptionAppt(null)
              setActionSuccess(message)
              const updatedList = await fetchAppointments()
              if (updatedList) {
                const updatedAppt = updatedList.find((item) => item.id === savedId)
                if (updatedAppt) {
                  setDetailAppt(updatedAppt)
                }
              }
            }}
          />
        )}
      </div>
    </div>
  )
}
