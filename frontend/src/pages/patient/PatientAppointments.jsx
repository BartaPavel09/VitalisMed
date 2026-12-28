import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, CalendarPlus, FileText, Plus, Star, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDateTime } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'

const STATUS_DOT = {
  scheduled: 'bg-[#1d4ed8]',
  completed: 'bg-[#047857]',
  cancelled: 'bg-[#9ca3af]'
}

/**
 * Patient appointments page displaying scheduled and past appointments, prescriptions, ratings, and cancellations.
 *
 * @return {JSX.Element} Patient appointments table view.
 */
export default function PatientAppointments() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionMessage, setActionMessage] = useState('')
  const [viewPrescription, setViewPrescription] = useState(null)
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
    } catch {
      setError('Failed to load patient appointments.')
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

  const handleCancel = async (id) => {
    setError('')
    setActionMessage('')
    try {
      await client.patch(`/patient/appointments/${id}/cancel`)
      setActionMessage('Appointment cancelled')
      fetchAppointments()
    } catch (err) {
      setError(extractApiError(err, 'Failed to cancel appointment.'))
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

  const openRatingModal = (appt) => {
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
      fetchAppointments()
    } catch (err) {
      setRatingError(extractApiError(err, 'Failed to submit rating.'))
    } finally {
      setRatingSubmitting(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#f7f5f0] py-8 sm:py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/patient/dashboard"
          className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-[#525450] transition-colors duration-150 hover:text-[#191b1a]"
        >
          <ArrowLeft className="h-4 w-4 text-[#6e706a]" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#191b1a]">
              Appointments
            </h1>
            <p className="mt-1 text-sm text-[#525450]">
              View scheduled and past appointments, digital prescriptions, and calendar reminders
            </p>
          </div>
          <Link
            to="/patient/book"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1d4ed8] px-4 text-sm font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f7f5f0]"
          >
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            <span>Book appointment</span>
          </Link>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-4 text-sm text-[#b91c1c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {actionMessage && (
          <div className="mb-6 rounded-xl border border-[#7ecba9] bg-[#e6f6ef] p-4 text-sm text-[#047857]">
            {actionMessage}
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e4e0d8] border-t-[#1d4ed8]"></div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#e4e0d8] bg-white shadow-[0_1px_2px_rgba(25,27,26,0.04)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e0d8] px-6 py-4">
              <h2 className="text-base font-medium text-[#191b1a]">Scheduled and past appointments</h2>
              <span className="font-mono text-xs text-[#6e706a]">Cancellation deadline: 24h in advance</span>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[#e4e0d8] text-left text-sm">
                <thead className="bg-[#f7f5f0]/70 text-xs font-medium text-[#6e706a]">
                  <tr>
                    <th className="py-3 pl-6 pr-4 font-medium">Doctor & specialty</th>
                    <th className="px-4 py-3 font-medium">Date & time</th>
                    <th className="px-4 py-3 font-medium">Symptoms</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="whitespace-nowrap py-3 pl-4 pr-6 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e4e0d8]">
                  {appointments.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-[#525450]">
                        No appointments scheduled yet. Select &quot;Book appointment&quot; to schedule one.
                      </td>
                    </tr>
                  ) : (
                    appointments.map((a) => (
                      <tr key={a.id} className="transition-colors duration-150 hover:bg-[#f7f5f0]/50">
                        <td className="py-4 pl-6 pr-4">
                          <div className="font-medium text-[#191b1a]">{a.doctor_name}</div>
                          <div className="mt-0.5 text-xs text-[#525450]">{a.specialty_name}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-4 font-mono text-xs tabular-nums text-[#191b1a]">
                          {formatDateTime(a.appointment_date)}
                        </td>
                        <td className="max-w-[220px] truncate px-4 py-4 text-xs text-[#525450]">
                          {a.symptoms || 'None specified'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-[#191b1a]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                STATUS_DOT[a.status] || 'bg-[#9ca3af]'
                              }`}
                            />
                            <span>{a.status}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-4 pl-4 pr-6 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {a.has_prescription && (
                              <button
                                type="button"
                                onClick={() => setViewPrescription(a)}
                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-2.5 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
                              >
                                <FileText className="h-3.5 w-3.5 text-[#525450]" strokeWidth={1.5} />
                                <span>Prescription</span>
                              </button>
                            )}

                            {a.status === 'completed' && (
                              a.has_rating ? (
                                <span className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#f7f5f0] px-2.5 font-mono text-xs tabular-nums text-[#525450]">
                                  <Star className="h-3.5 w-3.5 fill-[#b45309] text-[#b45309]" strokeWidth={1.5} />
                                  <span>{a.rating_score}/5</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openRatingModal(a)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-2.5 text-xs font-medium text-[#191b1a] transition-colors duration-150 hover:bg-[#efece5]/70"
                                >
                                  <Star className="h-3.5 w-3.5 text-[#b45309]" strokeWidth={1.5} />
                                  <span>Rate doctor</span>
                                </button>
                              )
                            )}

                            {a.status === 'scheduled' && (
                              <button
                                type="button"
                                onClick={() => handleDownloadIcs(a.id)}
                                aria-label="Download calendar reminder (.ics)"
                                title="Download calendar reminder (.ics)"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a]"
                              >
                                <CalendarPlus className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            )}

                            {a.can_cancel ? (
                              <button
                                type="button"
                                onClick={() => handleCancel(a.id)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#fecaca] bg-white px-2.5 text-xs font-medium text-[#b91c1c] transition-colors duration-150 hover:bg-[#fef2f2]"
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Cancel</span>
                              </button>
                            ) : a.status === 'scheduled' ? (
                              <span
                                className="font-mono text-xs text-[#6e706a]"
                                title="Cannot cancel less than 24h prior"
                              >
                                Locked (&lt;24h)
                              </span>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {viewPrescription && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-lg rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-start justify-between border-b border-[#e4e0d8] pb-4">
                <div>
                  <h3 className="text-lg font-medium text-[#191b1a]">Medical prescription</h3>
                  <p className="mt-0.5 text-xs text-[#525450]">
                    Dr. {viewPrescription.doctor_name} · {viewPrescription.specialty_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewPrescription(null)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <h4 className="text-xs font-medium text-[#6e706a]">Diagnosis</h4>
                  <p className="mt-1.5 rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] p-3.5 text-sm font-medium text-[#191b1a]">
                    {viewPrescription.diagnosis || 'No formal diagnosis noted'}
                  </p>
                </div>

                <div>
                  <h4 className="text-xs font-medium text-[#6e706a]">
                    Medication and administration instructions
                  </h4>
                  <p className="mt-1.5 whitespace-pre-line rounded-xl border border-[#e4e0d8] bg-[#f7f5f0] p-3.5 text-sm text-[#191b1a]">
                    {viewPrescription.medication_instructions || 'No prescription instructions'}
                  </p>
                </div>

                <div className="rounded-xl border border-[#e4e0d8] bg-[#f7f5f0]/70 p-3 text-xs text-[#525450]">
                  Informational reference only. Digital prescriptions support treatment adherence and cannot be used for pharmacy dispensing.
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewPrescription(null)}
                  className="h-9 rounded-lg bg-[#191b1a] px-4 text-xs font-medium text-white transition-colors duration-150 hover:bg-[#2f3230]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {ratingModalAppt && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#191b1a]/35 backdrop-blur-[2px] p-4">
            <div className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-[0_12px_32px_rgba(25,27,26,0.12)]">
              <div className="flex items-start justify-between border-b border-[#e4e0d8] pb-4">
                <div>
                  <h3 className="text-lg font-medium text-[#191b1a]">Rate doctor</h3>
                  <p className="mt-0.5 text-xs text-[#525450]">
                    Dr. {ratingModalAppt.doctor_name} · {ratingModalAppt.specialty_name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRatingModalAppt(null)}
                  className="rounded-lg p-1.5 text-[#6e706a] transition-colors duration-150 hover:bg-[#efece5] hover:text-[#191b1a]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>

              {ratingError && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-xs text-[#b91c1c]">
                  <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{ratingError}</span>
                </div>
              )}

              <form onSubmit={handleRatingSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="mb-2 block text-sm font-medium text-[#191b1a]">Score</label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        type="button"
                        key={star}
                        onClick={() => setRatingScore(star)}
                        className="rounded-lg p-1 transition-colors duration-150 hover:bg-[#efece5]"
                      >
                        <Star
                          className={`h-6 w-6 transition-colors duration-150 ${
                            star <= ratingScore
                              ? 'fill-[#b45309] text-[#b45309]'
                              : 'text-[#d5d0c5]'
                          }`}
                          strokeWidth={1.5}
                        />
                      </button>
                    ))}
                    <span className="ml-2 font-mono text-sm tabular-nums text-[#525450]">
                      {ratingScore} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="rating-comment" className="mb-1.5 block text-sm font-medium text-[#191b1a]">
                    Comment (optional)
                  </label>
                  <textarea
                    id="rating-comment"
                    rows={4}
                    value={ratingComment}
                    onChange={(e) => setRatingComment(e.target.value)}
                    placeholder="Share details about your medical appointment"
                    maxLength={1000}
                    className="w-full rounded-lg border border-[#e4e0d8] bg-white p-3 text-sm text-[#191b1a] placeholder:text-[#8c8e87] transition-colors duration-150 focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20"
                  />
                  <div className="mt-1 text-right font-mono text-xs tabular-nums text-[#6e706a]">
                    {ratingComment.length}/1000
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setRatingModalAppt(null)}
                    disabled={ratingSubmitting}
                    className="h-9 rounded-lg border border-[#e4e0d8] bg-white px-4 text-xs font-medium text-[#525450] transition-colors duration-150 hover:bg-[#efece5]/70 hover:text-[#191b1a] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={ratingSubmitting}
                    className="h-9 rounded-lg bg-[#1d4ed8] px-4 text-xs font-medium text-white transition-[background-color,transform] duration-150 hover:bg-[#1e40af] active:scale-[0.98] disabled:opacity-50"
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
