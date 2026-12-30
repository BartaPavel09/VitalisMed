import { useState, useEffect, useRef } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, ChevronDown, Clock, Stethoscope } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import client from '../../api/client'
import { formatTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const getLocalTodayString = () => {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const timeToMinutes = (timeStr) => {
  const [hours, minutes] = timeStr.slice(0, 5).split(':').map(Number)
  return hours * 60 + minutes
}

const minutesToTime = (totalMinutes) => {
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const minutes = String(totalMinutes % 60).padStart(2, '0')
  return `${hours}:${minutes}`
}

const buildLocalIsoDateTime = (dateStr, timeStr) => {
  const [year, month, day] = dateStr.split('-').map(Number)
  const [hours, minutes] = timeStr.split(':').map(Number)
  const localDate = new Date(year, month - 1, day, hours, minutes, 0)
  const offsetMinutes = -localDate.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absOffset = Math.abs(offsetMinutes)
  const offsetHours = String(Math.floor(absOffset / 60)).padStart(2, '0')
  const offsetMins = String(absOffset % 60).padStart(2, '0')
  return `${dateStr}T${timeStr}:00${sign}${offsetHours}:${offsetMins}`
}

/**
 * Appointment scheduling workflow allowing patients to filter by specialty, review doctor shifts, and book appointments.
 *
 * @return {JSX.Element} Appointment scheduling interface.
 */
export default function BookAppointment() {
  const location = useLocation()
  const initialSpecialtyId = location.state?.specialtyId || ''
  const initialSymptoms = location.state?.symptoms || ''
  const initialTriageUrgency = location.state?.triageUrgency || ''

  const [specialties, setSpecialties] = useState([])
  const [doctors, setDoctors] = useState([])
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpecialtyId)
  const [selectedDoctorId, setSelectedDoctorId] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [appointmentTime, setAppointmentTime] = useState('')
  const [bookedSlots, setBookedSlots] = useState([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [symptoms, setSymptoms] = useState(initialSymptoms)
  const [triageUrgency, setTriageUrgency] = useState(initialTriageUrgency)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const navigate = useNavigate()
  const redirectTimerRef = useRef(null)
  const slotsRequestIdRef = useRef(0)

  useEffect(() => {
    let active = true
    async function loadInitialDirectory() {
      try {
        const [specRes, docRes] = await Promise.all([
          client.get('/patient/specialties'),
          client.get(
            initialSpecialtyId
              ? `/patient/doctors?specialty_id=${initialSpecialtyId}`
              : '/patient/doctors'
          )
        ])
        if (!active) return
        setSpecialties(specRes.data)
        setDoctors(docRes.data)
      } catch {
        if (!active) return
        setError('Failed to load clinic doctor directories.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialDirectory()
    return () => {
      active = false
    }
  }, [initialSpecialtyId])

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  const fetchBookedSlots = async (doctorId, dateStr) => {
    const requestId = ++slotsRequestIdRef.current
    setLoadingSlots(true)
    try {
      const [year, month, day] = dateStr.split('-').map(Number)
      const tzOffsetMinutes = new Date(year, month - 1, day, 12, 0, 0).getTimezoneOffset()
      const res = await client.get(
        `/patient/doctors/${doctorId}/booked-slots?appointment_date=${dateStr}&tz_offset_minutes=${tzOffsetMinutes}`
      )
      if (slotsRequestIdRef.current === requestId) {
        setBookedSlots(res.data || [])
      }
    } catch {
      if (slotsRequestIdRef.current === requestId) {
        setBookedSlots([])
      }
    } finally {
      if (slotsRequestIdRef.current === requestId) {
        setLoadingSlots(false)
      }
    }
  }

  const fetchSpecialtiesAndDoctors = async (specId = '') => {
    setLoading(true)
    setError('')
    try {
      const [specRes, docRes] = await Promise.all([
        client.get('/patient/specialties'),
        client.get(specId ? `/patient/doctors?specialty_id=${specId}` : '/patient/doctors')
      ])
      setSpecialties(specRes.data)
      setDoctors(docRes.data)
    } catch {
      setError('Failed to load clinic doctor directories.')
    } finally {
      setLoading(false)
    }
  }

  const handleSpecialtyChange = (e) => {
    const specId = e.target.value
    setSelectedSpecialty(specId)
    setSelectedDoctorId('')
    setAppointmentTime('')
    slotsRequestIdRef.current += 1
    setBookedSlots([])
    setLoadingSlots(false)
    if (specId && initialSpecialtyId && specId !== initialSpecialtyId) {
      setTriageUrgency('')
    }
    fetchSpecialtiesAndDoctors(specId)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!appointmentTime) {
      setError('Please select an available 30 minute appointment time slot.')
      return
    }
    setError('')
    setSubmitting(true)

    try {
      const combinedDateTime = buildLocalIsoDateTime(appointmentDate, appointmentTime)

      await client.post('/patient/appointments', {
        doctor_id: parseInt(selectedDoctorId, 10),
        appointment_date: combinedDateTime,
        symptoms: symptoms.trim() || null,
        triage_urgency: triageUrgency || null
      })

      setSuccess(true)
      redirectTimerRef.current = setTimeout(() => {
        navigate('/patient/appointments')
      }, 1500)
    } catch (err) {
      setError(extractApiError(err, 'Failed to schedule appointment.'))
      if (selectedDoctorId && appointmentDate) {
        setAppointmentTime('')
        fetchBookedSlots(selectedDoctorId, appointmentDate)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const selectedDoctor = doctors.find((d) => d.id === parseInt(selectedDoctorId, 10))

  const getAvailableSlots = () => {
    if (!selectedDoctor || !appointmentDate) return { slots: [], statusMessage: '' }

    const isOnVacation = (selectedDoctor.vacations || []).some(
      (v) => appointmentDate >= v.start_date && appointmentDate <= v.end_date
    )
    if (isOnVacation) {
      return { slots: [], statusMessage: 'Doctor is on an approved vacation request on this date.' }
    }

    const [year, month, day] = appointmentDate.split('-').map(Number)
    const weekdayName = WEEKDAY_NAMES[new Date(year, month - 1, day).getDay()]
    const dayShifts = (selectedDoctor.shifts || []).filter((s) => s.day_of_week === weekdayName)

    if (dayShifts.length === 0) {
      return {
        slots: [],
        statusMessage: `Doctor has no medical shift hours on ${weekdayName.charAt(0).toUpperCase() + weekdayName.slice(1)}.`
      }
    }

    const slotSet = new Set()
    const todayStr = getLocalTodayString()
    const now = new Date()
    const nowMinutes = now.getHours() * 60 + now.getMinutes()

    dayShifts.forEach((shift) => {
      const startMin = timeToMinutes(shift.start_time)
      const endMin = timeToMinutes(shift.end_time)
      for (let m = startMin; m + 30 <= endMin; m += 30) {
        if (appointmentDate === todayStr && m <= nowMinutes) {
          continue
        }
        slotSet.add(minutesToTime(m))
      }
    })

    const allShiftSlots = Array.from(slotSet).sort()
    if (allShiftSlots.length === 0) {
      return { slots: [], statusMessage: 'No remaining 30 minute time slots available for this date.' }
    }

    const bookedSet = new Set(bookedSlots)
    const freeSlots = allShiftSlots.filter((slot) => !bookedSet.has(slot))
    if (freeSlots.length === 0) {
      return { slots: [], statusMessage: 'All 30 minute time slots are already reserved for this date.' }
    }
    return { slots: freeSlots, statusMessage: '' }
  }

  const { slots: availableSlots, statusMessage: slotStatusMessage } = getAvailableSlots()

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <Link to="/patient/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="card p-6 sm:p-8">
          <div className="border-b border-line pb-5">
            <h1 className="text-2xl font-medium tracking-[-0.02em] text-ink">
              Schedule medical appointment
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Choose a medical specialty, select a doctor, and pick an open 30 minute slot within their active shifts
            </p>
          </div>

          {error && (
            <div className="alert-error mt-6">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="alert-success mt-6">
              <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              <span>Appointment scheduled. Redirecting to appointments...</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="book-specialty" className="mb-1.5 block text-sm font-medium text-ink">
                Medical specialty
              </label>
              <div className="relative">
                <select
                  id="book-specialty"
                  value={selectedSpecialty}
                  onChange={handleSpecialtyChange}
                  className="select-field"
                >
                  <option value="">All medical specialties</option>
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  strokeWidth={1.5}
                />
              </div>
              {triageUrgency ? (
                <div className="mt-2 flex items-center justify-between rounded-lg border border-line bg-page px-3 py-2 text-xs text-ink-secondary">
                  <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-2">
                      <Stethoscope className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                      <span>Pre-filled from symptom triage</span>
                    </span>
                    <span>
                      Urgency:{' '}
                      <span className="font-medium capitalize text-ink">{triageUrgency}</span>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setTriageUrgency('')}
                    className="font-medium text-primary-hover hover:text-primary"
                  >
                    Clear
                  </button>
                </div>
              ) : (
                <p className="mt-1.5 text-xs text-ink-muted">
                  Not sure which specialty matches your symptoms?{' '}
                  <Link to="/patient/triage" className="font-medium text-primary-hover hover:text-primary">
                    Use symptom triage
                  </Link>
                </p>
              )}
            </div>

            <div>
              <label htmlFor="book-doctor" className="mb-1.5 block text-sm font-medium text-ink">
                Doctor
              </label>
              {loading ? (
                <div className="py-3 text-xs text-ink-muted">Loading doctors...</div>
              ) : (
                <div className="relative">
                  <select
                    id="book-doctor"
                    required
                    value={selectedDoctorId}
                    onChange={(e) => {
                      const docId = e.target.value
                      setSelectedDoctorId(docId)
                      setAppointmentTime('')
                      const doc = doctors.find((d) => d.id === parseInt(docId, 10))
                      if (doc && doc.specialty_id) {
                        const docSpecId = String(doc.specialty_id)
                        setSelectedSpecialty(docSpecId)
                        if (initialSpecialtyId && docSpecId !== initialSpecialtyId) {
                          setTriageUrgency('')
                        }
                      }
                      if (docId && appointmentDate) {
                        fetchBookedSlots(docId, appointmentDate)
                      } else {
                        slotsRequestIdRef.current += 1
                        setBookedSlots([])
                        setLoadingSlots(false)
                      }
                    }}
                    className="select-field"
                  >
                    <option value="">Select doctor</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.full_name} ({d.specialty_name})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    strokeWidth={1.5}
                  />
                </div>
              )}
            </div>

            {selectedDoctor && (
              <div className="panel-inset p-4">
                <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-ink">
                  <Clock className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.5} />
                  <span>Weekly shift hours</span>
                </div>
                {selectedDoctor.shifts.length === 0 ? (
                  <p className="text-xs text-ink-secondary">No recurring shifts assigned for this doctor.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedDoctor.shifts.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs tabular-nums text-ink-secondary"
                      >
                        <span className="font-sans font-medium capitalize text-ink">{s.day_of_week}</span>{' '}
                        {formatTime(s.start_time)} – {formatTime(s.end_time)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label htmlFor="book-date" className="mb-1.5 block text-sm font-medium text-ink">
                  Appointment date
                </label>
                <input
                  id="book-date"
                  type="date"
                  required
                  min={getLocalTodayString()}
                  value={appointmentDate}
                  onChange={(e) => {
                    const nextDate = e.target.value
                    setAppointmentDate(nextDate)
                    setAppointmentTime('')
                    if (selectedDoctorId && nextDate) {
                      fetchBookedSlots(selectedDoctorId, nextDate)
                    } else {
                      slotsRequestIdRef.current += 1
                      setBookedSlots([])
                      setLoadingSlots(false)
                    }
                  }}
                  className="input-field"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-medium text-ink">Available time slots</label>
                  <span className="font-mono text-xs text-ink-muted">30-min intervals</span>
                </div>
                {!selectedDoctor || !appointmentDate ? (
                  <div className="rounded-xl border border-dashed border-line-strong bg-page p-4 text-xs text-ink-muted">
                    Select a doctor and appointment date to view available 30 minute time slots.
                  </div>
                ) : loadingSlots ? (
                  <div className="panel-inset p-4 text-xs text-ink-muted">
                    Checking available time slots...
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="rounded-xl border border-warning-line bg-warning-soft p-4 text-xs text-warning-dark">
                    {slotStatusMessage}
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {availableSlots.map((slot) => {
                      const isSelected = appointmentTime === slot
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setAppointmentTime(slot)}
                          className={`h-9 rounded-lg border font-mono text-xs font-medium tabular-nums transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                            isSelected
                              ? 'border-primary bg-primary text-white'
                              : 'border-line bg-surface text-ink hover:border-primary hover:bg-page'
                          }`}
                        >
                          {formatTime(slot)}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="book-symptoms" className="mb-1.5 block text-sm font-medium text-ink">
                Symptoms or reason for appointment
              </label>
              <textarea
                id="book-symptoms"
                rows="3"
                value={symptoms}
                onChange={(e) => {
                  const nextVal = e.target.value
                  setSymptoms(nextVal)
                  if (!nextVal.trim()) {
                    setTriageUrgency('')
                  }
                }}
                placeholder="Sharp headache or persistent cough for 4 days"
                className="textarea-field"
              ></textarea>
            </div>

            <button
              type="submit"
              disabled={submitting || success}
              className="btn-primary w-full"
            >
              {submitting ? 'Scheduling...' : 'Confirm appointment'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
