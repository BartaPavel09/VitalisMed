import { useState, useEffect } from 'react'
import { AlertCircle, ArrowLeft, Check, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import client from '../../api/client'
import { formatDate } from '../../utils/dateFormat'
import { extractApiError } from '../../utils/apiError'
import { VACATION_STATUS_DOT } from '../../utils/statusStyles'

/**
 * Admin portal for reviewing and approving or rejecting doctor vacation requests.
 *
 * @return {JSX.Element} Vacation request management view.
 */
export default function VacationApprovals() {
  const [vacations, setVacations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function loadInitialVacations() {
      try {
        const res = await client.get('/admin/vacations')
        if (!active) return
        setVacations(res.data)
      } catch {
        if (!active) return
        setError('Failed to load vacation requests.')
      } finally {
        if (active) setLoading(false)
      }
    }

    loadInitialVacations()
    return () => {
      active = false
    }
  }, [])

  const fetchVacations = async () => {
    setError('')
    try {
      const res = await client.get('/admin/vacations')
      setVacations(res.data)
    } catch {
      setError('Failed to load vacation requests.')
    } finally {
      setLoading(false)
    }
  }

  const handleUpdateStatus = async (id, newStatus) => {
    setError('')
    try {
      await client.patch(`/admin/vacations/${id}/status`, { status: newStatus })
      fetchVacations()
    } catch (err) {
      setError(extractApiError(err, 'Failed to update vacation request status.'))
    }
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Link to="/admin/dashboard" className="back-link">
          <ArrowLeft className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
          <span>Back to overview</span>
        </Link>

        <div className="mb-8">
          <h1 className="page-title">Vacation requests</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Review and approve or reject doctor vacation requests
          </p>
        </div>

        {error && (
          <div className="alert-error mb-6 p-4">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="spinner"></div>
          </div>
        ) : (
          <div className="card">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead className="table-head">
                  <tr>
                    <th className="px-6 py-3 font-medium">Request</th>
                    <th className="px-6 py-3 font-medium">Vacation interval</th>
                    <th className="px-6 py-3 font-medium">Reason</th>
                    <th className="px-6 py-3 font-medium">Status</th>
                    <th className="px-6 py-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {vacations.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-6 py-12 text-center text-sm text-ink-secondary">
                        No vacation requests submitted yet.
                      </td>
                    </tr>
                  ) : (
                    vacations.map((v) => (
                      <tr key={v.id} className="transition-colors duration-150 hover:bg-page/50">
                        <td className="whitespace-nowrap px-6 py-4">
                          <div className="font-mono text-xs font-medium tabular-nums text-ink">
                            REQ-#{v.id}
                          </div>
                          <div className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                            {formatDate(v.created_at)}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 font-mono text-xs font-medium tabular-nums text-ink">
                          {formatDate(v.start_date)} – {formatDate(v.end_date)}
                        </td>
                        <td className="max-w-sm px-6 py-4 text-xs text-ink-secondary">
                          {v.reason || 'No justification provided'}
                        </td>
                        <td className="whitespace-nowrap px-6 py-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium capitalize text-ink">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                VACATION_STATUS_DOT[v.status] || 'bg-neutral-dot'
                              }`}
                            />
                            <span>{v.status}</span>
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-4 text-right">
                          {v.status === 'pending' ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(v.id, 'approved')}
                                className="btn-success"
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleUpdateStatus(v.id, 'rejected')}
                                className="btn-danger h-8 px-3"
                              >
                                <X className="h-3.5 w-3.5" strokeWidth={1.5} />
                                <span>Reject</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs capitalize text-ink-muted">
                              Decision recorded ({v.status})
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
